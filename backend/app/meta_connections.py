"""Workspace scoped Meta OAuth and encrypted credential storage."""
import hashlib
import json
import os
import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Depends, HTTPException, Query, Request as WebRequest, Response
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.adapters import require_marketing_write
from app.database import get_db

router = APIRouter()
GRAPH_VERSION = "v27.0"
FB_SCOPES = ("pages_show_list", "pages_manage_posts", "pages_read_engagement")
IG_SCOPES = ("instagram_business_basic", "instagram_business_content_publish", "instagram_business_manage_insights")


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
        with urlopen(req, timeout=12) as response:
            result = json.loads(response.read())
        if not isinstance(result, dict) or result.get("error"):
            raise ValueError
        return result
    except Exception as exc:
        # Never surface provider payloads: they may contain credentials or user data.
        raise HTTPException(502, "Meta authorization could not be completed.") from exc


def _credentials(platform: str):
    client_id = os.getenv("META_CLIENT_ID" if platform == "facebook" else "META_IG_CLIENT_ID", "")
    client_secret = os.getenv("META_CLIENT_SECRET" if platform == "facebook" else "META_IG_CLIENT_SECRET", "")
    redirect_uri = os.getenv("META_REDIRECT_URI" if platform == "facebook" else "META_IG_REDIRECT_URI", "")
    if not client_id or not client_secret or not redirect_uri:
        raise HTTPException(503, "Meta authorization is not configured.")
    return client_id, client_secret, redirect_uri


def _state_row(db: Session, state: str, workspace: str, user: str, platform: str):
    row = db.execute(text("""SELECT state_digest, pending_ciphertext FROM meta_oauth_states
      WHERE state_digest=:digest AND workspace_id=:workspace AND owner_user_id=:user AND platform=:platform
      AND consumed_at IS NULL AND expires_at > now() FOR UPDATE"""),
      {"digest": hashlib.sha256(state.encode()).hexdigest(), "workspace": workspace, "user": user, "platform": platform}).mappings().first()
    if row is None:
        raise HTTPException(400, "OAuth state is invalid or expired.")
    return row


class OAuthCompletion(BaseModel):
    platform: str = Field(pattern="^(facebook|instagram)$")
    code: str = Field(min_length=1, max_length=4096)
    state: str = Field(min_length=32, max_length=256)


class PageSelection(BaseModel):
    state: str = Field(min_length=32, max_length=256)
    page_id: str = Field(min_length=1, max_length=255)


@router.get("/workspace/meta/connections")
def list_connections(response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "private, no-store"
    rows = db.execute(text("""SELECT id, platform, remote_account_id, name, status, scopes, token_expires_at, generation
      FROM platform_connections WHERE workspace_id=:workspace ORDER BY platform"""), {"workspace": identity.organization_id}).mappings().all()
    fb = all(os.getenv(k) for k in ("META_CLIENT_ID", "META_CLIENT_SECRET", "META_REDIRECT_URI"))
    ig = all(os.getenv(k) for k in ("META_IG_CLIENT_ID", "META_IG_CLIENT_SECRET", "META_IG_REDIRECT_URI"))
    return {"configured": {"facebook": fb, "instagram": ig}, "connections": [dict(r) for r in rows]}


@router.post("/workspace/meta/connections/{platform}/start")
def start_oauth(platform: str, request: WebRequest, response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    if platform not in ("facebook", "instagram"):
        raise HTTPException(404, "Unknown platform.")
    client_id, _, redirect_uri = _credentials(platform)
    now = datetime.now(timezone.utc)
    state = secrets.token_urlsafe(32)
    scopes = FB_SCOPES if platform == "facebook" else IG_SCOPES
    db.execute(text("DELETE FROM meta_oauth_states WHERE expires_at < :now OR consumed_at IS NOT NULL"), {"now": now})
    db.execute(text("""INSERT INTO meta_oauth_states(state_digest, workspace_id, owner_user_id, platform, expires_at)
      VALUES (:digest,:workspace,:user,:platform,:expires)"""), {"digest": hashlib.sha256(state.encode()).hexdigest(),
      "workspace": identity.organization_id, "user": identity.user_id, "platform": platform, "expires": now + timedelta(minutes=10)})
    db.commit()
    if platform == "facebook":
        url = "https://www.facebook.com/" + GRAPH_VERSION + "/dialog/oauth"
        params = {"client_id": client_id, "redirect_uri": redirect_uri, "state": state, "response_type": "code",
                 "scope": ",".join(scopes), "auth_type": "rerequest"}
    else:
        url = "https://www.instagram.com/oauth/authorize"
        params = {"client_id": client_id, "redirect_uri": redirect_uri, "state": state, "response_type": "code",
                 "scope": ",".join(scopes), "enable_fb_login": "0", "force_authentication": "1"}
    response.headers["Cache-Control"] = "no-store"
    return {"authorization_url": url + "?" + urlencode(params), "state": state, "redirect_uri": redirect_uri}


@router.post("/workspace/meta/connections/oauth")
def complete_oauth(payload: OAuthCompletion, response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    _, secret, redirect_uri = _credentials(payload.platform)
    state = _state_row(db, payload.state, identity.organization_id, identity.user_id, payload.platform)
    token_host = "graph.facebook.com" if payload.platform == "facebook" else "api.instagram.com"
    if payload.platform == "facebook":
        short = _provider_json(f"https://{token_host}/{GRAPH_VERSION}/oauth/access_token", {"client_id": os.getenv("META_CLIENT_ID"), "client_secret": secret, "redirect_uri": redirect_uri, "code": payload.code})
        token = _provider_json(f"https://{token_host}/{GRAPH_VERSION}/oauth/access_token", {"grant_type": "fb_exchange_token", "client_id": os.getenv("META_CLIENT_ID"), "client_secret": secret, "fb_exchange_token": short["access_token"]})
        access = token["access_token"]
        graph = f"https://{token_host}/{GRAPH_VERSION}"
        permissions = _provider_json(graph + "/me/permissions?" + urlencode({"access_token": access})).get("data", [])
        granted = {item.get("permission") for item in permissions if item.get("status") == "granted"}
        if not set(FB_SCOPES).issubset(granted):
            raise HTTPException(400, "Required Facebook Page permissions were not granted.")
        pages = _provider_json(graph + "/me/accounts?" + urlencode({"access_token": access, "fields": "id,name,access_token,tasks"})).get("data", [])
        pages = [p for p in pages if "CREATE_CONTENT" in p.get("tasks", []) and p.get("id") and p.get("access_token")]
        if not pages:
            raise HTTPException(400, "No eligible Page with content publishing consent was found.")
        db.execute(text("UPDATE meta_oauth_states SET pending_ciphertext=:pending WHERE state_digest=:digest"), {"pending": _seal({"pages": pages}), "digest": state["state_digest"]})
        db.commit()
        response.headers["Cache-Control"] = "private, no-store"
        return {"platform": "facebook", "pages": [{"id": p["id"], "name": p["name"]} for p in pages], "state": payload.state}
    short = _provider_json("https://api.instagram.com/oauth/access_token", {"client_id": os.getenv("META_IG_CLIENT_ID"), "client_secret": secret, "grant_type": "authorization_code", "redirect_uri": redirect_uri, "code": payload.code})
    granted_ig = short.get("permissions")
    if isinstance(granted_ig, str):
        granted_ig = granted_ig.split(",")
    if granted_ig is not None and not set(IG_SCOPES).issubset(set(granted_ig)):
        raise HTTPException(400, "Required Instagram permissions were not granted.")
    long = _provider_json("https://graph.instagram.com/access_token", {"grant_type": "ig_exchange_token", "client_secret": secret, "access_token": short["access_token"]})
    access = long["access_token"]
    user = _provider_json("https://graph.instagram.com/me?" + urlencode({"fields": "user_id,username", "access_token": access}))
    expires = datetime.now(timezone.utc) + timedelta(seconds=int(long.get("expires_in", 5184000)))
    return _save_connection(db, response, identity.organization_id, "instagram", str(user["user_id"]), user.get("username", "Instagram"), access, list(IG_SCOPES), expires, state["state_digest"])


@router.post("/workspace/meta/connections/facebook/pages")
def select_page(payload: PageSelection, response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    row = _state_row(db, payload.state, identity.organization_id, identity.user_id, "facebook")
    if not row["pending_ciphertext"]:
        raise HTTPException(409, "Complete OAuth before selecting a Page.")
    pages = _open(row["pending_ciphertext"]).get("pages", [])
    page = next((p for p in pages if secrets.compare_digest(str(p.get("id", "")), payload.page_id)), None)
    if page is None:
        raise HTTPException(400, "Selected Page was not consented for this workspace.")
    return _save_connection(db, response, identity.organization_id, "facebook", page["id"], page.get("name", "Facebook Page"), page["access_token"], list(FB_SCOPES), None, row["state_digest"])


def _save_connection(db, response, workspace, platform, remote_id, name, token, scopes, expires, digest):
    db.execute(text("""INSERT INTO platform_connections(workspace_id, platform, remote_account_id, name, status, token_ciphertext, scopes, token_expires_at)
      VALUES (:workspace,:platform,:remote,:name,'connected',:ciphertext,:scopes,:expires)
      ON CONFLICT(workspace_id,platform) DO UPDATE SET remote_account_id=EXCLUDED.remote_account_id,name=EXCLUDED.name,
      status='connected',token_ciphertext=EXCLUDED.token_ciphertext,scopes=EXCLUDED.scopes,token_expires_at=EXCLUDED.token_expires_at,
      generation=platform_connections.generation+1,updated_at=now()"""), {"workspace": workspace, "platform": platform, "remote": str(remote_id), "name": name,
      "ciphertext": _seal({"access_token": token}), "scopes": scopes, "expires": expires})
    db.execute(text("UPDATE meta_oauth_states SET consumed_at=now(),pending_ciphertext=NULL WHERE state_digest=:digest"), {"digest": digest})
    db.commit()
    response.headers["Cache-Control"] = "private, no-store"
    return {"status": "connected", "platform": platform, "remote_account_id": str(remote_id), "name": name}


@router.delete("/workspace/meta/connections/{connection_id}")
def disconnect(connection_id: int, response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    row = db.execute(text("""UPDATE platform_connections SET status='disconnected',token_ciphertext=NULL,generation=generation+1,updated_at=now()
      WHERE id=:id AND workspace_id=:workspace RETURNING id, platform"""), {"id": connection_id, "workspace": identity.organization_id}).mappings().first()
    if row is None:
        raise HTTPException(404, "Connection not found.")
    db.commit()
    response.headers["Cache-Control"] = "private, no-store"
    return {"status": "disconnected", "id": row["id"], "platform": row["platform"]}
