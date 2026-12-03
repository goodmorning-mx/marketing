"""Workspace scoped Meta OAuth and encrypted credential storage."""
import hashlib
import json
import os
import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode, urlsplit
from typing import Literal
from urllib.request import HTTPRedirectHandler, Request, build_opener

from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import instagram_onboarding
from app.adapters import require_marketing_write
from app.config import get_settings
from app.database import get_db
from app.publish_jobs import active_owner
from app import meta_settings

router = APIRouter()
GRAPH_VERSION = "v27.0"
FB_SCOPES = ("pages_show_list", "pages_manage_posts", "pages_read_engagement")
IG_SCOPES = ("instagram_business_basic", "instagram_business_content_publish", "instagram_business_manage_insights")
MAX_PROVIDER_RESPONSE = 256 * 1024


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _cipher() -> Fernet:
    return meta_settings.token_fernet()


def _seal(value: dict) -> str:
    return _cipher().encrypt(json.dumps(value, separators=(",", ":")).encode()).decode()


def _open(value: str) -> dict:
    return json.loads(_cipher().decrypt(value.encode()))


def open_publish_token(connection_row, now: datetime, *, purpose="access_token"):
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
        return _open(get("token_ciphertext"))[purpose]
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
    if (get("platform") != "instagram" or get("onboarding_method", "legacy") != "legacy"
            or get("status") != "connected" or not expires):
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
def _provider_json(url: str, data: dict | None = None, *, bearer: str | None = None) -> dict:
    body = urlencode(data).encode() if data is not None else None
    headers = {"Content-Type": "application/x-www-form-urlencoded"} if body else {}
    if bearer is not None:
        headers["Authorization"] = f"Bearer {bearer}"
    req = Request(url, data=body, headers=headers)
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


def _credentials(platform: str, method: str = "legacy", db: Session | None = None):
    graph_login = platform == "facebook" or method in instagram_onboarding.METHODS
    if graph_login and db is not None:
        shared = meta_settings.resolve(db)
        client_id, client_secret = shared.client_id, shared.client_secret
        redirect_uri = shared.fb_redirect_uri if platform == "facebook" else shared.ig_redirect_uri
    else:
        client_id = os.getenv("META_CLIENT_ID" if graph_login else "META_IG_CLIENT_ID", "")
        client_secret = os.getenv("META_CLIENT_SECRET" if graph_login else "META_IG_CLIENT_SECRET", "")
        redirect_uri = os.getenv("META_REDIRECT_URI" if platform == "facebook" else "META_IG_REDIRECT_URI", "")
    if platform == "facebook":
        config_id = shared.fb_config_id if graph_login and db is not None else os.getenv("META_FB_LOGIN_CONFIG_ID", "")
    elif method == "unified":
        config_id = os.getenv("META_IG_UNIFIED_LOGIN_CONFIG_ID", "")
        if os.getenv("META_IG_UNIFIED_MINIMAL_SCOPES_CONFIRMED") != "true":
            raise HTTPException(503, {"code": "setup_unavailable", "message": "Instagram Unified Login permissions are not configured."})
    elif method == "facebook_page":
        config_id = shared.ig_page_config_id if db is not None else os.getenv("META_IG_PAGE_LOGIN_CONFIG_ID", "")
    else:
        config_id = ""
    if not client_id or not client_secret or not redirect_uri or (graph_login and not config_id):
        raise HTTPException(503, {"code": "setup_unavailable", "message": "Meta authorization is not configured."})
    try:
        parsed = urlsplit(redirect_uri)
        origin = f"{parsed.scheme}://{parsed.netloc}"
        if (parsed.scheme == "https" and parsed.hostname and not parsed.username and not parsed.password
                and parsed.path == "/workspace/channels/oauth/" and not parsed.query and not parsed.fragment
                and origin in get_settings().allowed_origins):
            return client_id, client_secret, redirect_uri, config_id
    except ValueError:
        pass
    raise HTTPException(503, {"code": "setup_unavailable", "message": "Meta authorization redirect is not configured."})


def _state_row(db: Session, state: str, workspace: str, user: str, platform: str, *, pending=False):
    row = db.execute(text("""SELECT state_digest, pending_ciphertext, onboarding_method FROM meta_oauth_states
      WHERE state_digest=:digest AND workspace_id=:workspace AND owner_user_id=:user AND platform=:platform
      AND invalidated_at IS NULL AND expires_at > now() AND ((consumed_at IS NULL AND :pending = false) OR
          (consumed_at IS NOT NULL AND :pending = true AND pending_ciphertext IS NOT NULL)) FOR UPDATE"""),
      {"digest": hashlib.sha256(state.encode()).hexdigest(), "workspace": workspace, "user": user, "platform": platform, "pending": pending}).mappings().first()
    if row is None:
        raise HTTPException(400, {"code": "state_expired", "message": "OAuth state is invalid or expired."})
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
        raise HTTPException(400, {"code": "state_expired", "message": "OAuth state is invalid or expired."})
    return row


def _workspace_platform_lock(db: Session, workspace: str, platform: str):
    # Existing attempts lock their state row before this workspace/platform lock.
    # A start takes the lock before creating its new row.
    db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:key)::bigint)"), {"key": f"meta-connection:{workspace}:{platform}"})


def _secure_redirect(platform: str, method: str = "legacy", db: Session | None = None) -> bool:
    try:
        _credentials(platform, method, db)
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


class InstagramSelection(BaseModel):
    state: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")
    account_id: str = Field(pattern=r"^[0-9]{1,64}$")


class PageSelection(BaseModel):
    state: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")
    page_id: str = Field(pattern=r"^[0-9]{1,64}$")


@router.get("/workspace/meta/connections")
def list_connections(response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    _require_active_owner(db, identity)
    response.headers["Cache-Control"] = "private, no-store"
    rows = db.execute(text("""SELECT id, platform, remote_account_id, name, status, scopes, token_expires_at, generation, onboarding_method
      FROM platform_connections WHERE workspace_id=:workspace ORDER BY platform"""), {"workspace": identity.organization_id}).mappings().all()
    encryption = _encryption_configured()
    fb = encryption and _secure_redirect("facebook", db=db)
    methods = {method: encryption and _secure_redirect("instagram", method, db) for method in instagram_onboarding.METHODS}
    ig = any(methods.values()) or (encryption and _secure_redirect("instagram", db=db))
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
    return {"configured": {"facebook": fb, "instagram": ig}, "instagram_methods": methods, "connections": connections}


@router.get("/workspace/meta/connections/instagram-diagnostic")
def instagram_permission_diagnostic(response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    """Return the latest sanitized Page-linked Instagram callback rejection in DEV."""
    response.headers["Cache-Control"] = "private, no-store"
    if get_settings().app_env != "dev" or not meta_settings.operator_allowed(identity.email):
        raise HTTPException(404, "Diagnostic not found.")
    _require_active_owner(db, identity)
    row = db.execute(text("""SELECT diagnostic_error_category, diagnostic_recognized_permissions,
          diagnostic_unknown_count, diagnostic_pages_returned, diagnostic_pages_with_linked_instagram,
          diagnostic_pages_with_required_tasks, diagnostic_accounts_with_valid_profile,
          diagnostic_accounts_after_scope_targets, diagnostic_page_task_lookup FROM meta_oauth_states
        WHERE workspace_id=:workspace AND owner_user_id=:user AND platform='instagram'
          AND onboarding_method='facebook_page'
          AND (diagnostic_error_category IS NOT NULL OR diagnostic_page_task_lookup IS NOT NULL)
        ORDER BY created_at DESC LIMIT 1"""),
        {"workspace": identity.organization_id, "user": identity.user_id}).mappings().first()
    if row is None:
        raise HTTPException(404, "Diagnostic not found.")
    result = {
        "error_category": row["diagnostic_error_category"],
        "recognized": row["diagnostic_recognized_permissions"] or [],
        "unknown_count": row["diagnostic_unknown_count"],
    }
    if row["diagnostic_error_category"] == "no_eligible_asset":
        result["asset_counts"] = {
            "pages_returned": row["diagnostic_pages_returned"],
            "pages_with_linked_instagram": row["diagnostic_pages_with_linked_instagram"],
            "pages_with_required_tasks": row["diagnostic_pages_with_required_tasks"],
            "accounts_with_valid_profile": row["diagnostic_accounts_with_valid_profile"],
            "accounts_after_scope_targets": row["diagnostic_accounts_after_scope_targets"],
        }
    if row["diagnostic_page_task_lookup"] is not None:
        result["page_task_lookup"] = row["diagnostic_page_task_lookup"]
    return result


@router.post("/workspace/meta/connections/{platform}/start")
def start_oauth(platform: str, response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db),
                method: Literal["legacy", "unified", "facebook_page"] = "legacy"):
    if platform not in ("facebook", "instagram") or (platform == "facebook" and method != "legacy"):
        raise HTTPException(404, "Unknown platform.")
    _require_active_owner(db, identity)
    client_id, _, redirect_uri, config_id = _credentials(platform, method, db)
    _cipher()
    now = datetime.now(timezone.utc)
    db.execute(text("DELETE FROM meta_oauth_states WHERE expires_at < :now"), {"now": now})
    # Serialize state creation with disconnect so it cannot leave an earlier attempt valid.
    _workspace_platform_lock(db, identity.organization_id, platform)
    if platform == "instagram":
        existing = db.execute(text("""
            SELECT status, onboarding_method, token_expires_at FROM platform_connections
            WHERE workspace_id=:workspace AND platform='instagram'
        """), {"workspace": identity.organization_id}).mappings().first()
        if existing and existing["status"] != "disconnected" and (
            existing["onboarding_method"] != method
            or method != "legacy" and existing["status"] == "connected"
            and (not existing["token_expires_at"] or existing["token_expires_at"] > now)
        ):
            raise HTTPException(409, {"code": "connection_conflict", "message": "Disconnect the current Instagram account before changing sign-in method."})
    state = secrets.token_urlsafe(32)
    scopes = FB_SCOPES if platform == "facebook" else IG_SCOPES
    db.execute(text("""INSERT INTO meta_oauth_states(state_digest, workspace_id, owner_user_id, platform, expires_at, onboarding_method)
      VALUES (:digest,:workspace,:user,:platform,:expires,:method)"""), {"digest": hashlib.sha256(state.encode()).hexdigest(),
      "workspace": identity.organization_id, "user": identity.user_id, "platform": platform, "expires": now + timedelta(minutes=10), "method": method})
    db.commit()
    if platform == "facebook":
        url = "https://www.facebook.com/" + GRAPH_VERSION + "/dialog/oauth"
        params = {"client_id": client_id, "redirect_uri": redirect_uri, "state": state, "response_type": "code",
                 "scope": ",".join(scopes), "auth_type": "rerequest", "config_id": config_id,
                 "override_default_response_type": "true"}
    elif method in instagram_onboarding.METHODS:
        url = "https://www.facebook.com/" + GRAPH_VERSION + "/dialog/oauth"
        params = {"client_id": client_id, "redirect_uri": redirect_uri, "state": state,
                  "response_type": "code", "config_id": config_id, "override_default_response_type": "true"}
        if method == "unified":
            params["prompt"] = "login"
    else:
        url = "https://www.instagram.com/oauth/authorize"
        params = {"client_id": client_id, "redirect_uri": redirect_uri, "state": state, "response_type": "code",
                 "scope": ",".join(scopes), "enable_fb_login": "0", "force_authentication": "1"}
    response.headers["Cache-Control"] = "no-store"
    return {"authorization_url": url + "?" + urlencode(params), "state": state, "redirect_uri": redirect_uri}


@router.post("/workspace/meta/connections/oauth")
def complete_oauth(payload: OAuthCompletion, response: Response, identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    _require_active_owner(db, identity)
    state = _state_row(db, payload.state, identity.organization_id, identity.user_id, payload.platform)
    method = state["onboarding_method"]
    client, secret, redirect_uri, config = _credentials(payload.platform, method, db)
    _cipher()
    db.execute(text("UPDATE meta_oauth_states SET consumed_at=now() WHERE state_digest=:digest"), {"digest": state["state_digest"]})
    db.commit()  # The authorization code is burned even if any provider operation fails.
    token_host = "graph.facebook.com" if payload.platform == "facebook" else "api.instagram.com"
    if payload.platform == "facebook":
        short = _provider_json(f"https://{token_host}/{GRAPH_VERSION}/oauth/access_token?" + urlencode({"client_id": client, "client_secret": secret, "redirect_uri": redirect_uri, "code": payload.code}))
        short_token = _provider_token(short)
        token = _provider_json(f"https://{token_host}/{GRAPH_VERSION}/oauth/access_token?" + urlencode({"grant_type": "fb_exchange_token", "client_id": client, "client_secret": secret, "fb_exchange_token": short_token}))
        access = _provider_token(token)
        graph = f"https://{token_host}/{GRAPH_VERSION}"
        permissions = _provider_json(graph + "/me/permissions", bearer=access).get("data", [])
        if not isinstance(permissions, list) or any(not isinstance(item, dict) for item in permissions):
            raise HTTPException(502, "Meta authorization could not be completed.")
        granted = {item.get("permission") for item in permissions if item.get("status") == "granted"}
        if not set(FB_SCOPES).issubset(granted):
            raise HTTPException(400, {"code": "permissions_missing", "message": "Required Facebook Page permissions were not granted."})
        if not granted.issubset(set(FB_SCOPES) | {"public_profile"}):
            raise HTTPException(400, {"code": "permissions_unsupported", "message": "The Facebook configuration requested an unsupported permission."})
        pages = instagram_onboarding.bounded_assets(_provider_json, "me/accounts", access, "id,name,access_token,tasks")
        pages = [p for p in pages if instagram_onboarding.identifier(p.get("id")) and isinstance(p.get("name"), str)
                 and p["name"].strip() and isinstance(p.get("access_token"), str)
                 and p["access_token"] and len(p["access_token"]) <= 8192
                 and isinstance(p.get("tasks"), list)
                 and {"CREATE_CONTENT", "MESSAGING"}.issubset(t for t in p["tasks"] if isinstance(t, str))]
        if not pages:
            raise HTTPException(400, {"code": "no_eligible_asset", "message": "No eligible Page with content publishing and messaging access was shared."})
        _require_active_owner(db, identity)
        _lock_current_state(db, state["state_digest"], identity.organization_id, identity.user_id, payload.platform)
        db.execute(text("UPDATE meta_oauth_states SET pending_ciphertext=:pending WHERE state_digest=:digest AND consumed_at IS NOT NULL AND invalidated_at IS NULL"), {"pending": _seal({"pages": pages}), "digest": state["state_digest"]})
        db.commit()
        response.headers["Cache-Control"] = "private, no-store"
        return {"platform": "facebook", "pages": [{"id": str(p["id"]), "name": p["name"][:255]} for p in pages], "state": payload.state}
    if method in instagram_onboarding.METHODS:
        asset_diagnostic = {}
        page_task_diagnostic = {}
        stage_diagnostic = {}
        try:
            inherited_scopes = ()
            connected_page = None
            if method == "facebook_page" and get_settings().app_env == "dev":
                facebook = db.execute(text("""SELECT id, platform, remote_account_id, status, token_ciphertext,
                          token_expires_at, scopes, page_can_analyze, generation FROM platform_connections
                    WHERE workspace_id=:workspace AND platform='facebook' AND status='connected'"""),
                    {"workspace": identity.organization_id}).mappings().first()
                if facebook and isinstance(facebook["scopes"], (list, tuple, set)):
                    inherited_scopes = set(facebook["scopes"]) & instagram_onboarding.FACEBOOK_PAGE_INHERITED_SCOPES
                    page_access = open_publish_token(facebook, datetime.now(timezone.utc))
                    page_id = instagram_onboarding.identifier(facebook["remote_account_id"])
                    if (page_id and page_access and set(FB_SCOPES).issubset(set(facebook["scopes"]))):
                        connected_page = {
                            "id": page_id,
                            "access_token": page_access,
                            "grant_ref": {
                                "connection_id": facebook["id"],
                                "generation": facebook["generation"],
                                "create_content": True,
                                "messaging": True,
                                "analyze": facebook["page_can_analyze"] is True,
                                "scopes_verified": True,
                            },
                        }
            consent = instagram_onboarding.discover(_provider_json, method, client, secret, config,
                                                   redirect_uri, payload.code,
                                                   inherited_scopes=inherited_scopes,
                                                   asset_diagnostic=asset_diagnostic,
                                                   page_task_diagnostic=page_task_diagnostic,
                                                   connected_page=connected_page,
                                                   stage_diagnostic=stage_diagnostic)
        except HTTPException as exc:
            detail = exc.detail if isinstance(exc.detail, dict) else {}
            if (get_settings().app_env == "dev" and method == "facebook_page"
                    and exc.status_code == 502 and stage_diagnostic.get("stage") in {
                        "token_exchange", "permission_inspection", "connected_page_lookup", "page_discovery"
                    }):
                safe_detail = {
                    "message": "Meta authorization could not be completed.",
                    "diagnostic_stage": stage_diagnostic["stage"],
                }
                exc.detail = safe_detail
                detail = safe_detail
            safe_lookup = None
            lookup_result = page_task_diagnostic.get("lookup_result")
            if (get_settings().app_env == "dev" and method == "facebook_page"
                    and lookup_result in {"provider_failure", "pagination_incomplete", "pagination_malformed",
                                          "page_not_found", "page_found"}):
                safe_lookup = {
                    "request_failed": lookup_result == "provider_failure",
                    "pagination_incomplete": lookup_result == "pagination_incomplete",
                    "pagination_malformed": lookup_result == "pagination_malformed",
                }
                if lookup_result in {"page_not_found", "page_found"}:
                    safe_lookup["matching_page_found"] = lookup_result == "page_found"
                    safe_lookup["pages_examined"] = min(100, max(0, page_task_diagnostic.get("pages_examined", 0)))
                if lookup_result == "page_not_found":
                    for name in ("fallback_attempted", "facebook_create_content_proof",
                                 "facebook_messaging_proof", "facebook_analyze_proof",
                                 "page_token_metadata_checked", "page_token_metadata_verified",
                                 "scope_targets_allow_asset", "fallback_applied"):
                        if name in page_task_diagnostic:
                            safe_lookup[name] = page_task_diagnostic[name] is True
                if lookup_result == "page_found":
                    safe_lookup.update({
                        "tasks_present": page_task_diagnostic.get("tasks_present") is True,
                        "tasks_is_list": page_task_diagnostic.get("tasks_is_list") is True,
                        "malformed_task_count": min(1000, max(0, page_task_diagnostic.get("malformed_task_count", 0))),
                        "recognized_tasks": [name for name in page_task_diagnostic.get("recognized_tasks", [])
                                             if name in instagram_onboarding.DIAGNOSTIC_PAGE_TASKS][:26],
                        "unrecognized_task_count": min(1000, max(0, page_task_diagnostic.get("unrecognized_task_count", 0))),
                        "create_content_present": page_task_diagnostic.get("create_content_present") is True,
                        "analyze_present": page_task_diagnostic.get("analyze_present") is True,
                        "messaging_present": page_task_diagnostic.get("messaging_present") is True,
                    })
            diagnostic = detail.get("permission_diagnostic")
            if get_settings().app_env == "dev" and method == "facebook_page" and detail.get("code") == "permissions_unsupported" and isinstance(diagnostic, dict):
                allowed = instagram_onboarding.DIAGNOSTIC_PERMISSIONS
                reported = diagnostic.get("recognized")
                reported = reported if isinstance(reported, (list, tuple, set)) else []
                recognized = sorted({name for name in reported
                                     if isinstance(name, str) and name in allowed})
                unknown_count = diagnostic.get("unknown_count")
                if isinstance(unknown_count, int) and not isinstance(unknown_count, bool) and unknown_count >= 0:
                    try:
                        db.execute(text("""UPDATE meta_oauth_states SET diagnostic_error_category=:category,
                              diagnostic_recognized_permissions=:recognized, diagnostic_unknown_count=:unknown_count
                            WHERE state_digest=:digest AND workspace_id=:workspace AND owner_user_id=:user
                              AND platform='instagram' AND onboarding_method='facebook_page'"""),
                            {"category": "permissions_unsupported", "recognized": recognized,
                             "unknown_count": unknown_count, "digest": state["state_digest"],
                             "workspace": identity.organization_id, "user": identity.user_id})
                        db.commit()
                    except Exception:
                        db.rollback()
            elif (get_settings().app_env == "dev" and method == "facebook_page"
                  and detail.get("code") == "no_eligible_asset" and asset_diagnostic):
                try:
                    db.execute(text("""UPDATE meta_oauth_states SET diagnostic_error_category=:category,
                          diagnostic_recognized_permissions=NULL, diagnostic_unknown_count=NULL,
                          diagnostic_pages_returned=:pages_returned,
                          diagnostic_pages_with_linked_instagram=:linked_pages,
                          diagnostic_pages_with_required_tasks=:task_pages,
                          diagnostic_accounts_with_valid_profile=:valid_accounts,
                          diagnostic_accounts_after_scope_targets=:target_accounts,
                          diagnostic_page_task_lookup=CAST(:lookup AS JSONB)
                        WHERE state_digest=:digest AND workspace_id=:workspace AND owner_user_id=:user
                          AND platform='instagram' AND onboarding_method='facebook_page'"""),
                        {"category": "no_eligible_asset",
                         "pages_returned": asset_diagnostic["pages_returned"],
                         "linked_pages": asset_diagnostic["pages_with_linked_instagram"],
                         "task_pages": asset_diagnostic["pages_with_required_tasks"],
                         "valid_accounts": asset_diagnostic["accounts_with_valid_profile"],
                         "target_accounts": asset_diagnostic["accounts_after_scope_targets"],
                         "lookup": json.dumps(safe_lookup, separators=(",", ":")) if safe_lookup is not None else None,
                         "digest": state["state_digest"], "workspace": identity.organization_id,
                         "user": identity.user_id})
                    db.commit()
                except Exception:
                    db.rollback()
            if safe_lookup is not None and exc.status_code == 502:
                try:
                    db.execute(text("""UPDATE meta_oauth_states SET diagnostic_page_task_lookup=CAST(:lookup AS JSONB)
                        WHERE state_digest=:digest AND workspace_id=:workspace AND owner_user_id=:user
                          AND platform='instagram' AND onboarding_method='facebook_page'"""),
                        {"lookup": json.dumps(safe_lookup, separators=(",", ":")),
                         "digest": state["state_digest"], "workspace": identity.organization_id,
                         "user": identity.user_id})
                    db.commit()
                except Exception:
                    db.rollback()
            raise
        _require_active_owner(db, identity)
        _lock_current_state(db, state["state_digest"], identity.organization_id, identity.user_id, payload.platform)
        db.execute(text("UPDATE meta_oauth_states SET pending_ciphertext=:pending WHERE state_digest=:digest"),
                   {"pending": _seal(consent), "digest": state["state_digest"]})
        db.commit()
        response.headers["Cache-Control"] = "private, no-store"
        return {"platform": "instagram", "state": payload.state,
                "accounts": [{"id": key, "name": item["name"]} for key, item in consent["choices"].items()]}
    short = _instagram_short_data(_provider_json("https://api.instagram.com/oauth/access_token", {"client_id": os.getenv("META_IG_CLIENT_ID"), "client_secret": secret, "grant_type": "authorization_code", "redirect_uri": redirect_uri, "code": payload.code}))
    granted_ig = short.get("permissions")
    if isinstance(granted_ig, str):
        granted_ig = granted_ig.split(",")
    if not isinstance(granted_ig, list) or not set(IG_SCOPES).issubset(set(granted_ig)):
        raise HTTPException(400, {"code": "permissions_missing", "message": "Required Instagram permissions were not granted."})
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
        raise HTTPException(400, {"code": "asset_not_authorized", "message": "Selected Page was not consented for this workspace."})
    scopes = list(FB_SCOPES)
    return _save_connection(db, response, identity.organization_id, "facebook", page["id"],
                            page.get("name", "Facebook Page"), page["access_token"], scopes, None,
                            row["state_digest"], page_can_analyze="ANALYZE" in page.get("tasks", []))


@router.post("/workspace/meta/connections/instagram/accounts")
def select_instagram(payload: InstagramSelection, response: Response,
                     identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    _require_active_owner(db, identity)
    row = _state_row(db, payload.state, identity.organization_id, identity.user_id, "instagram", pending=True)
    method = row["onboarding_method"]
    if method not in instagram_onboarding.METHODS:
        raise HTTPException(400, {"code": "asset_not_authorized", "message": "This Instagram account was not authorized."})
    _, _, _, config = _credentials("instagram", method, db)
    consent = _open(row["pending_ciphertext"])
    selected = consent["choices"].get(payload.account_id)
    if not selected or selected["credentials"]["config_id"] != config:
        raise HTTPException(400, {"code": "asset_not_authorized", "message": "This Instagram account was not authorized."})
    expires = datetime.fromisoformat(consent["expires"]) if consent["expires"] else None
    if expires is not None and expires <= datetime.now(timezone.utc):
        raise HTTPException(400, {"code": "state_expired", "message": "This Instagram authorization expired."})
    credential = selected["credentials"]
    has_facebook_ref = "facebook_grant_ref" in credential
    facebook_ref = credential.pop("facebook_grant_ref", None)
    if has_facebook_ref:
        _workspace_platform_lock(db, identity.organization_id, "facebook")
        facebook = db.execute(text("""SELECT id, remote_account_id, status, token_ciphertext,
                  token_expires_at, scopes, page_can_analyze, generation FROM platform_connections
                WHERE workspace_id=:workspace AND platform='facebook' FOR UPDATE"""),
            {"workspace": identity.organization_id}).mappings().first()
        now = datetime.now(timezone.utc)
        facebook_token = open_publish_token(facebook, now) if facebook else None
        facebook_valid = (
            isinstance(facebook_ref, dict) and facebook is not None
            and facebook["id"] == facebook_ref.get("connection_id")
            and facebook["generation"] == facebook_ref.get("generation")
            and facebook["remote_account_id"] == credential.get("page_id")
            and facebook["status"] == "connected" and facebook_token
            and set(FB_SCOPES).issubset(set(facebook["scopes"] or []))
            and facebook["page_can_analyze"] is True
        )
        if not facebook_valid:
            db.execute(text("""UPDATE meta_oauth_states SET invalidated_at=now(), pending_ciphertext=NULL,
                  consumed_at=COALESCE(consumed_at,now())
                WHERE state_digest=:digest AND workspace_id=:workspace AND owner_user_id=:user
                  AND platform='instagram' AND onboarding_method='facebook_page'
                  AND invalidated_at IS NULL"""),
                {"digest": row["state_digest"], "workspace": identity.organization_id,
                 "user": identity.user_id})
            db.commit()
            raise HTTPException(400, {"code": "state_expired",
                                      "message": "The linked Facebook Page connection changed. Restart Instagram connection."})
    return _save_connection(db, response, identity.organization_id, "instagram", payload.account_id,
                            selected["name"], selected["credentials"]["access_token"], consent["scopes"],
                            expires, row["state_digest"], method=method, credential=credential)


def _save_connection(db, response, workspace, platform, remote_id, name, token, scopes, expires, digest,
                     *, page_can_analyze=False, method="legacy", credential=None):
    _workspace_platform_lock(db, workspace, platform)
    if platform == "facebook":
        existing = db.execute(text("""
            SELECT remote_account_id FROM platform_connections
            WHERE workspace_id=:workspace AND platform='facebook'
              AND status IN ('connected', 'reconnect_required') FOR UPDATE
        """), {"workspace": workspace}).scalar()
        if existing is not None and existing != str(remote_id):
            raise HTTPException(409, {"code": "connection_conflict",
                                      "message": "Disconnect the current Facebook Page before selecting a different Page."})
    if platform == "instagram":
        existing = db.execute(text("""
            SELECT status, remote_account_id, onboarding_method, token_expires_at FROM platform_connections
            WHERE workspace_id=:workspace AND platform='instagram' FOR UPDATE
        """), {"workspace": workspace}).mappings().first()
        already_connected = existing and existing["status"] == "connected" and (
            not existing["token_expires_at"] or existing["token_expires_at"] > datetime.now(timezone.utc)
        )
        if existing and existing["status"] != "disconnected" and (
            existing["onboarding_method"] != method or existing["remote_account_id"] != str(remote_id)
            or already_connected and method != "legacy"
        ):
            raise HTTPException(409, {"code": "connection_conflict", "message": "Disconnect the current Instagram account before selecting another account or sign-in method."})
    db.execute(text("""INSERT INTO platform_connections(workspace_id, platform, remote_account_id, name, status, token_ciphertext, scopes, token_expires_at, page_can_analyze, onboarding_method)
      VALUES (:workspace,:platform,:remote,:name,'connected',:ciphertext,:scopes,:expires,:analyze,:method)
      ON CONFLICT(workspace_id,platform) WHERE workspace_id IS NOT NULL DO UPDATE SET remote_account_id=EXCLUDED.remote_account_id,name=EXCLUDED.name,
      status='connected',token_ciphertext=EXCLUDED.token_ciphertext,scopes=EXCLUDED.scopes,token_expires_at=EXCLUDED.token_expires_at,
      page_can_analyze=EXCLUDED.page_can_analyze,onboarding_method=EXCLUDED.onboarding_method,analytics_retry_after=NULL,
      generation=platform_connections.generation+1,updated_at=now()"""), {"workspace": workspace, "platform": platform, "remote": str(remote_id), "name": name,
      "ciphertext": _seal(credential or {"access_token": token}), "scopes": scopes, "expires": expires,
      "analyze": page_can_analyze, "method": method})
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
