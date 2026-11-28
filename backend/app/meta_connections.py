"""Workspace scoped Meta OAuth and encrypted credential storage."""
import hashlib
import json
import os
import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.adapters import require_marketing_write
from app.analytics import analytics_configured
from app.config import get_settings
from app.database import get_db
from app.publish_jobs import active_owner

router = APIRouter()
GRAPH_VERSION = "v27.0"
FB_SCOPES = ("pages_show_list", "pages_manage_posts", "pages_read_engagement")
FB_INSIGHTS_SCOPE = "read_insights"
IG_SCOPES = ("instagram_business_basic", "instagram_business_content_publish", "instagram_business_manage_insights")
MAX_PROVIDER_RESPONSE = 256 * 1024


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _cipher() -> Fernet:
    key = os.getenv("META_TOKEN_ENCRYPTION_KEY", "")
    if not key:
        raise HTTPException(503, "Meta credential encryption is not configured.")
    try:
        return Fernet(key.encode())
    except (ValueError, TypeError) as exc:
        raise HTTPException(503, "Meta credential encryption is not configured.") from exc


def _seal(value: dict) -> str:
    return _cipher().encrypt(json.dumps(value, separators=(",", ":")).encode()).decode()


def _open(value: str) -> dict:
    return json.loads(_cipher().decrypt(value.encode()))


def open_publish_token(connection_row, now: datetime):
    """Return a valid stored token for the worker; otherwise return None."""
    get = connection_row.get if hasattr(connection_row, "get") else lambda k, d=None: getattr(connection_row, k, d)
    if get("status") != "connected" or not get("token_ciphertext"):
        return None
    expires = get("token_expires_at")
    if expires is not None:
        if expires.tzinfo is None:
            expires = expires.replace(tzinfo=timezone.utc)
        if expires <= now:
            return None
    try:
        return _open(get("token_ciphertext"))["access_token"]
    except (InvalidToken, ValueError, KeyError, TypeError):
        return None


class TokenRefreshError(Exception):
    """Provider refresh failed; caller should mark this connection for reconnect."""


def refresh_publish_token(connection_row, now: datetime):
    """Return refreshed ciphertext/expiry near expiration, or None when not due.

    Callers must persist this only if workspace, connection id and generation still
    match the row used for this request.
    """
    get = connection_row.get if hasattr(connection_row, "get") else lambda k, d=None: getattr(connection_row, k, d)
    expires = get("token_expires_at")
    if get("platform") != "instagram" or get("status") != "connected" or not expires:
        return None
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires > now + timedelta(days=10):
        return None
    try:
        token = _open(get("token_ciphertext"))["access_token"]
        result = _provider_json("https://graph.instagram.com/refresh_access_token?" + urlencode({"grant_type": "ig_refresh_token", "access_token": token}))
        refreshed = result["access_token"]
        new_expiry = now + timedelta(seconds=int(result.get("expires_in", 5184000)))
        return refreshed, _seal({"access_token": refreshed}), new_expiry
    except (InvalidToken, ValueError, KeyError, TypeError, HTTPException) as exc:
        raise TokenRefreshError("Instagram token refresh failed.") from exc
def _provider_json(url: str, data: dict | None = None) -> dict:
    body = urlencode(data).encode() if data is not None else None
    req = Request(url, data=body, headers={"Content-Type": "application/x-www-form-urlencoded"} if body else {})
    try:
        with build_opener(_NoRedirect()).open(req, timeout=12) as response:
            raw = response.read(MAX_PROVIDER_RESPONSE + 1)
        if len(raw) > MAX_PROVIDER_RESPONSE:
            raise ValueError
        result = json.loads(raw)
        if not isinstance(result, dict) or result.get("error"):
            raise ValueError
        return result
    except Exception:
        # Avoid exposing provider payloads, codes, tokens, or chained transport details.
        raise HTTPException(502, "Meta authorization could not be completed.") from None


def _provider_token(payload: dict) -> str:
    token = payload.get("access_token")
    if not isinstance(token, str) or not token or len(token) > 8192:
        raise HTTPException(502, "Meta authorization could not be completed.")
    return token


def _instagram_short_data(payload: dict) -> dict:
    rows = payload.get("data")
    if not isinstance(rows, list) or not rows or not isinstance(rows[0], dict):
        raise HTTPException(502, "Meta authorization could not be completed.")
    return rows[0]


def _credentials(platform: str):
    client_id = os.getenv("META_CLIENT_ID" if platform == "facebook" else "META_IG_CLIENT_ID", "")
    client_secret = os.getenv("META_CLIENT_SECRET" if platform == "facebook" else "META_IG_CLIENT_SECRET", "")
    redirect_uri = os.getenv("META_REDIRECT_URI" if platform == "facebook" else "META_IG_REDIRECT_URI", "")
    if platform == "facebook":
        config_id = os.getenv("META_FB_LOGIN_CONFIG_ID", "")
    else:
        config_id = ""
    if not client_id or not client_secret or not redirect_uri or (platform == "facebook" and not config_id):
        raise HTTPException(503, "Meta authorization is not configured.")
    try:
        parsed = urlsplit(redirect_uri)
        origin = f"{parsed.scheme}://{parsed.netloc}"
        if (parsed.scheme == "https" and parsed.hostname and not parsed.username and not parsed.password
                and parsed.path == "/workspace/channels/oauth/" and not parsed.query and not parsed.fragment
                and origin in get_settings().allowed_origins):
            return client_id, client_secret, redirect_uri, config_id
    except ValueError:
        pass
    raise HTTPException(503, "Meta authorization redirect is not configured.")


def _state_row(db: Session, state: str, workspace: str, user: str, platform: str, *, pending=False):
    row = db.execute(text("""SELECT state_digest, pending_ciphertext FROM meta_oauth_states
      WHERE state_digest=:digest AND workspace_id=:workspace AND owner_user_id=:user AND platform=:platform
      AND invalidated_at IS NULL AND expires_at > now() AND ((consumed_at IS NULL AND :pending = false) OR
          (consumed_at IS NOT NULL AND :pending = true AND pending_ciphertext IS NOT NULL)) FOR UPDATE"""),
      {"digest": hashlib.sha256(state.encode()).hexdigest(), "workspace": workspace, "user": user, "platform": platform, "pending": pending}).mappings().first()
    if row is None:
        raise HTTPException(400, "OAuth state is invalid or expired.")
    return row


def _require_active_owner(db: Session, identity):
    if not active_owner(db, identity.organization_id, identity.user_id, lock=True):
        raise HTTPException(403, "Workspace owner access is no longer active.")


def _lock_current_state(db: Session, digest: str, workspace: str, user: str, platform: str):
    row = db.execute(text("""SELECT state_digest FROM meta_oauth_states
      WHERE state_digest=:digest AND workspace_id=:workspace AND owner_user_id=:user AND platform=:platform
        AND consumed_at IS NOT NULL AND invalidated_at IS NULL AND expires_at > now()
        AND pending_ciphertext IS NULL FOR UPDATE"""),
      {"digest": digest, "workspace": workspace, "user": user, "platform": platform}).first()
    if row is None:
        raise HTTPException(400, "OAuth state is invalid or expired.")
    return row


def _workspace_platform_lock(db: Session, workspace: str, platform: str):
    # OAuth paths always lock the state row before this workspace/platform lock.
    db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:key)::bigint)"), {"key": f"meta-connection:{workspace}:{platform}"})


def _secure_redirect(platform: str) -> bool:
    try:
        _credentials(platform)
    except HTTPException:
        return False
    return True


def _encryption_configured() -> bool:
    try:
        _cipher()
        return True
    except HTTPException:
        return False


class OAuthCompletion(BaseModel):
    platform: str = Field(pattern="^(facebook|instagram)$")
    code: str = Field(min_length=1, max_length=4096)
    state: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


class PageSelection(BaseModel):
    state: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")
    page_id: str = Field(pattern=r"^[0-9]{1,64}$")


@router.get("/workspace/meta/connections")
def list_connections(response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    _require_active_owner(db, identity)
    response.headers["Cache-Control"] = "private, no-store"
    rows = db.execute(text("""SELECT id, platform, remote_account_id, name, status, scopes, token_expires_at, generation
      FROM platform_connections WHERE workspace_id=:workspace ORDER BY platform"""), {"workspace": identity.organization_id}).mappings().all()
    encryption = _encryption_configured()
    fb = encryption and bool(os.getenv("META_FB_LOGIN_CONFIG_ID")) and _secure_redirect("facebook")
    ig = encryption and _secure_redirect("instagram")
    connections = []
    now = datetime.now(timezone.utc)
    for row in rows:
        connection = dict(row)
        expiry = connection["token_expires_at"]
        if (connection["platform"] == "instagram" and expiry is not None
                and (expiry.replace(tzinfo=timezone.utc) if expiry.tzinfo is None else expiry) <= now
                and connection["status"] == "connected"):
            connection["status"] = "reconnect_required"
        connections.append(connection)
    return {"configured": {"facebook": fb, "instagram": ig}, "connections": connections}


@router.post("/workspace/meta/connections/{platform}/start")
def start_oauth(platform: str, response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    if platform not in ("facebook", "instagram"):
        raise HTTPException(404, "Unknown platform.")
    _require_active_owner(db, identity)
    client_id, _, redirect_uri, config_id = _credentials(platform)
    _cipher()
    now = datetime.now(timezone.utc)
    state = secrets.token_urlsafe(32)
    scopes = FB_SCOPES if platform == "facebook" else IG_SCOPES
    if platform == "facebook" and analytics_configured():
        scopes = (*scopes, FB_INSIGHTS_SCOPE)
    db.execute(text("DELETE FROM meta_oauth_states WHERE expires_at < :now"), {"now": now})
    db.execute(text("""INSERT INTO meta_oauth_states(state_digest, workspace_id, owner_user_id, platform, expires_at)
      VALUES (:digest,:workspace,:user,:platform,:expires)"""), {"digest": hashlib.sha256(state.encode()).hexdigest(),
      "workspace": identity.organization_id, "user": identity.user_id, "platform": platform, "expires": now + timedelta(minutes=10)})
    db.commit()
    if platform == "facebook":
        url = "https://www.facebook.com/" + GRAPH_VERSION + "/dialog/oauth"
        params = {"client_id": client_id, "redirect_uri": redirect_uri, "state": state, "response_type": "code",
                 "scope": ",".join(scopes), "auth_type": "rerequest", "config_id": config_id,
                 "override_default_response_type": "true"}
    else:
        url = "https://www.instagram.com/oauth/authorize"
        params = {"client_id": client_id, "redirect_uri": redirect_uri, "state": state, "response_type": "code",
                 "scope": ",".join(scopes), "enable_fb_login": "0", "force_authentication": "1"}
    response.headers["Cache-Control"] = "no-store"
    return {"authorization_url": url + "?" + urlencode(params), "state": state, "redirect_uri": redirect_uri}


@router.post("/workspace/meta/connections/oauth")
def complete_oauth(payload: OAuthCompletion, response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    _, secret, redirect_uri, _ = _credentials(payload.platform)
    _cipher()
    _require_active_owner(db, identity)
    state = _state_row(db, payload.state, identity.organization_id, identity.user_id, payload.platform)
    db.execute(text("UPDATE meta_oauth_states SET consumed_at=now() WHERE state_digest=:digest"), {"digest": state["state_digest"]})
    db.commit()  # The authorization code is burned even if any provider operation fails.
    token_host = "graph.facebook.com" if payload.platform == "facebook" else "api.instagram.com"
    if payload.platform == "facebook":
        short = _provider_json(f"https://{token_host}/{GRAPH_VERSION}/oauth/access_token?" + urlencode({"client_id": os.getenv("META_CLIENT_ID"), "client_secret": secret, "redirect_uri": redirect_uri, "code": payload.code}))
        short_token = _provider_token(short)
        token = _provider_json(f"https://{token_host}/{GRAPH_VERSION}/oauth/access_token?" + urlencode({"grant_type": "fb_exchange_token", "client_id": os.getenv("META_CLIENT_ID"), "client_secret": secret, "fb_exchange_token": short_token}))
        access = _provider_token(token)
        graph = f"https://{token_host}/{GRAPH_VERSION}"
        permissions = _provider_json(graph + "/me/permissions?" + urlencode({"access_token": access})).get("data", [])
        if not isinstance(permissions, list) or any(not isinstance(item, dict) for item in permissions):
            raise HTTPException(502, "Meta authorization could not be completed.")
        granted = {item.get("permission") for item in permissions if item.get("status") == "granted"}
        if not set(FB_SCOPES).issubset(granted):
            raise HTTPException(400, "Required Facebook Page permissions were not granted.")
        pages = _provider_json(graph + "/me/accounts?" + urlencode({"access_token": access, "fields": "id,name,access_token,tasks"})).get("data", [])
        if not isinstance(pages, list) or any(not isinstance(page, dict) for page in pages):
            raise HTTPException(502, "Meta authorization could not be completed.")
        pages = [p for p in pages if isinstance(p.get("id"), (str, int)) and isinstance(p.get("name"), str)
                 and isinstance(p.get("access_token"), str) and isinstance(p.get("tasks"), list)
                 and all(isinstance(task, str) for task in p["tasks"])
                 and "CREATE_CONTENT" in p["tasks"]]
        if not pages:
            raise HTTPException(400, "No eligible Page with content publishing consent was found.")
        _require_active_owner(db, identity)
        _lock_current_state(db, state["state_digest"], identity.organization_id, identity.user_id, payload.platform)
        db.execute(text("UPDATE meta_oauth_states SET pending_ciphertext=:pending WHERE state_digest=:digest AND consumed_at IS NOT NULL AND invalidated_at IS NULL"), {"pending": _seal({"pages": pages, "read_insights": FB_INSIGHTS_SCOPE in granted}), "digest": state["state_digest"]})
        db.commit()
        response.headers["Cache-Control"] = "private, no-store"
        return {"platform": "facebook", "pages": [{"id": str(p["id"]), "name": p["name"][:255]} for p in pages], "state": payload.state}
    short = _instagram_short_data(_provider_json("https://api.instagram.com/oauth/access_token", {"client_id": os.getenv("META_IG_CLIENT_ID"), "client_secret": secret, "grant_type": "authorization_code", "redirect_uri": redirect_uri, "code": payload.code}))
    granted_ig = short.get("permissions")
    if isinstance(granted_ig, str):
        granted_ig = granted_ig.split(",")
    if not isinstance(granted_ig, list) or not set(IG_SCOPES).issubset(set(granted_ig)):
        raise HTTPException(400, "Required Instagram permissions were not granted.")
    short_token = _provider_token(short)
    long = _provider_json("https://graph.instagram.com/access_token?" + urlencode({"grant_type": "ig_exchange_token", "client_secret": secret, "access_token": short_token}))
    access = _provider_token(long)
    # Business Login for Instagram is documented for Business and Creator accounts.
    # Its successful token exchange is the professional-account proof; do not rely
    # on undocumented account_type fields or Facebook debug_token for IG tokens.
    user = _provider_json("https://graph.instagram.com/" + GRAPH_VERSION + "/me?" + urlencode({"fields": "user_id,username", "access_token": access}))
    if not isinstance(user.get("user_id"), (str, int)) or not isinstance(user.get("username"), str):
        raise HTTPException(400, "Instagram did not return an eligible professional account.")
    expires = datetime.now(timezone.utc) + timedelta(seconds=int(long.get("expires_in", 5184000)))
    _require_active_owner(db, identity)
    _lock_current_state(db, state["state_digest"], identity.organization_id, identity.user_id, payload.platform)
    return _save_connection(db, response, identity.organization_id, "instagram", str(user["user_id"]), user.get("username", "Instagram"), access, list(IG_SCOPES), expires, state["state_digest"])


@router.post("/workspace/meta/connections/facebook/pages")
def select_page(payload: PageSelection, response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    _require_active_owner(db, identity)
    row = _state_row(db, payload.state, identity.organization_id, identity.user_id, "facebook", pending=True)
    if not row["pending_ciphertext"]:
        raise HTTPException(409, "Complete OAuth before selecting a Page.")
    consent = _open(row["pending_ciphertext"])
    pages = consent.get("pages", [])
    page = next((p for p in pages if secrets.compare_digest(str(p.get("id", "")), payload.page_id)), None)
    if page is None:
        raise HTTPException(400, "Selected Page was not consented for this workspace.")
    scopes = list(FB_SCOPES)
    if consent.get("read_insights"):
        scopes.append(FB_INSIGHTS_SCOPE)
    return _save_connection(db, response, identity.organization_id, "facebook", page["id"],
                            page.get("name", "Facebook Page"), page["access_token"], scopes, None,
                            row["state_digest"], page_can_analyze="ANALYZE" in page.get("tasks", []))


def _save_connection(db, response, workspace, platform, remote_id, name, token, scopes, expires, digest, *, page_can_analyze=False):
    _workspace_platform_lock(db, workspace, platform)
    db.execute(text("""INSERT INTO platform_connections(workspace_id, platform, remote_account_id, name, status, token_ciphertext, scopes, token_expires_at, page_can_analyze)
      VALUES (:workspace,:platform,:remote,:name,'connected',:ciphertext,:scopes,:expires,:analyze)
      ON CONFLICT(workspace_id,platform) WHERE workspace_id IS NOT NULL DO UPDATE SET remote_account_id=EXCLUDED.remote_account_id,name=EXCLUDED.name,
      status='connected',token_ciphertext=EXCLUDED.token_ciphertext,scopes=EXCLUDED.scopes,token_expires_at=EXCLUDED.token_expires_at,
      page_can_analyze=EXCLUDED.page_can_analyze,analytics_retry_after=NULL,
      generation=platform_connections.generation+1,updated_at=now()"""), {"workspace": workspace, "platform": platform, "remote": str(remote_id), "name": name,
      "ciphertext": _seal({"access_token": token}), "scopes": scopes, "expires": expires, "analyze": page_can_analyze})
    db.execute(text("UPDATE meta_oauth_states SET consumed_at=now(),pending_ciphertext=NULL WHERE state_digest=:digest"), {"digest": digest})
    db.commit()
    response.headers["Cache-Control"] = "private, no-store"
    return {"status": "connected", "platform": platform, "remote_account_id": str(remote_id), "name": name}


@router.delete("/workspace/meta/connections/{connection_id}")
def disconnect(connection_id: int, response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    _require_active_owner(db, identity)
    existing = db.execute(text("SELECT platform FROM platform_connections WHERE id=:id AND workspace_id=:workspace"),
                          {"id": connection_id, "workspace": identity.organization_id}).first()
    if existing is None:
        raise HTTPException(404, "Connection not found.")
    platform = existing.platform
    db.execute(text("SELECT state_digest FROM meta_oauth_states WHERE workspace_id=:workspace AND platform=:platform FOR UPDATE"),
               {"workspace": identity.organization_id, "platform": platform})
    _workspace_platform_lock(db, identity.organization_id, platform)
    db.execute(text("""UPDATE meta_oauth_states SET invalidated_at=now(),pending_ciphertext=NULL,consumed_at=COALESCE(consumed_at,now())
      WHERE workspace_id=:workspace AND platform=:platform AND invalidated_at IS NULL"""),
      {"workspace": identity.organization_id, "platform": platform})
    row = db.execute(text("""UPDATE platform_connections SET status='disconnected',token_ciphertext=NULL,generation=generation+1,updated_at=now()
      WHERE id=:id AND workspace_id=:workspace RETURNING id, platform"""), {"id": connection_id, "workspace": identity.organization_id}).mappings().first()
    db.commit()
    response.headers["Cache-Control"] = "private, no-store"
    return {"status": "disconnected", "id": row["id"], "platform": row["platform"]}
