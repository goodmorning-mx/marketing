"""Asset and credential discovery for Meta's Instagram Graph login configurations."""

import re
from datetime import datetime, timezone
from urllib.parse import urlencode

from fastapi import HTTPException

GRAPH = "https://graph.facebook.com/v27.0"
METHODS = ("unified", "facebook_page")
INSTAGRAM_SCOPES = {"instagram_basic", "instagram_content_publish", "instagram_manage_insights"}
IG_MESSAGING_SCOPES = {"instagram_manage_messages"}
PAGE_SCOPES = {
    "pages_show_list", "pages_read_engagement", "pages_manage_metadata", "pages_messaging",
}
BUSINESS_SCOPES = {"business_management"}
DEFAULT_SCOPES = {"public_profile"}


def identifier(value):
    if isinstance(value, (str, int)) and not isinstance(value, bool) and re.fullmatch(r"[0-9]{1,64}", str(value)):
        return str(value)
    return None


def token(payload):
    value = payload.get("access_token")
    if isinstance(value, str) and value and len(value) <= 8192:
        return value
    raise HTTPException(502, "Meta did not return a usable access token.")


def graph(fetch, path, *, bearer=None, **query):
    return fetch(f"{GRAPH}/{path}?" + urlencode(query), bearer=bearer)


def bounded_assets(fetch, path, access, fields):
    rows, cursors, after = [], set(), None
    for _ in range(4):
        query = {"fields": fields, "limit": 25}
        if after:
            query["after"] = after
        response = graph(fetch, path, bearer=access, **query)
        data = response.get("data")
        if not isinstance(data, list) or len(data) > 25 or any(not isinstance(row, dict) for row in data):
            break
        rows.extend(data)
        paging = response.get("paging") or {}
        if not isinstance(paging, dict):
            break
        if not paging.get("next"):
            return rows
        cursor_data = paging.get("cursors")
        after = cursor_data.get("after") if isinstance(cursor_data, dict) else None
        if not isinstance(after, str) or not re.fullmatch(r"[A-Za-z0-9._~=-]{1,512}", after) or after in cursors:
            break
        cursors.add(after)
    raise HTTPException(502, "Meta asset discovery was incomplete. Try again.")


def _expiry(debug, field):
    value = debug.get(field, 0)
    if value == 0:
        return None
    try:
        expiry = datetime.fromtimestamp(value, timezone.utc)
    except (OSError, OverflowError, TypeError, ValueError):
        raise HTTPException(502, "Meta returned an invalid credential expiry.") from None
    if expiry <= datetime.now(timezone.utc):
        raise HTTPException(400, {"code": "state_expired", "message": "Meta returned an expired authorization."})
    return expiry


def _inspect(fetch, access, client, secret, expected, allowed):
    debug = graph(fetch, "debug_token", input_token=access, bearer=f"{client}|{secret}").get("data")
    if not isinstance(debug, dict) or debug.get("is_valid") is not True or str(debug.get("app_id")) != client:
        raise HTTPException(400, "Meta did not return authorization for this configuration.")
    scopes = debug.get("scopes")
    if not isinstance(scopes, list) or any(not isinstance(scope, str) for scope in scopes) or not expected.issubset(scopes):
        raise HTTPException(400, {"code": "permissions_missing", "message": "Required Instagram permissions were not granted."})
    # Only the Page-linked Facebook Login path is approved to request messaging.
    # Unified Login remains gated until its minimum permission set is confirmed.
    if not set(scopes).issubset(allowed):
        raise HTTPException(400, {"code": "permissions_unsupported", "message": "The Instagram configuration requested an unsupported permission."})
    expiries = [x for field in ("expires_at", "data_access_expires_at") if (x := _expiry(debug, field))]
    restrictions = {}
    granular = debug.get("granular_scopes") or []
    if not isinstance(granular, list):
        raise HTTPException(502, "Meta returned invalid Instagram permission targets.")
    for item in granular:
        if (not isinstance(item, dict) or item.get("scope") not in expected
                or item.get("scope") in BUSINESS_SCOPES or "target_ids" not in item):
            continue
        targets = item["target_ids"]
        if not isinstance(targets, list) or any(identifier(target) is None for target in targets):
            raise HTTPException(502, "Meta returned invalid Instagram permission targets.")
        restrictions.setdefault(item["scope"], set()).update(map(str, targets))
    return sorted(expected), min(expiries, default=None), restrictions


def discover(fetch, method, client, secret, config, redirect, code):
    if method not in METHODS:
        raise HTTPException(400, "Unsupported Instagram authorization method.")
    expected = INSTAGRAM_SCOPES | (IG_MESSAGING_SCOPES | PAGE_SCOPES | BUSINESS_SCOPES
                                    if method == "facebook_page" else set())
    allowed = expected | DEFAULT_SCOPES
    access = token(graph(fetch, "oauth/access_token", client_id=client, client_secret=secret,
                         redirect_uri=redirect, code=code))
    if method == "facebook_page":
        access = token(graph(fetch, "oauth/access_token", grant_type="fb_exchange_token",
                             client_id=client, client_secret=secret, fb_exchange_token=access))
    scopes, expires, restrictions = _inspect(fetch, access, client, secret, expected, allowed)
    credentials = {"config_id": config}
    if method == "unified":
        business = identifier(graph(fetch, "me", bearer=access, fields="client_business_id").get("client_business_id"))
        if not business:
            raise HTTPException(400, {"code": "no_eligible_asset", "message": "No eligible Instagram business portfolio was shared."})
        credentials.update(access_token=access, insights_token=access, business_id=business)
        assets = bounded_assets(fetch, "me/assigned_instagram_accounts", access, "id,username")
    else:
        credentials["insights_token"] = access
        pages = bounded_assets(fetch, "me/accounts", access, "id,tasks,access_token,instagram_business_account{id,username}")
        assets = []
        for page in pages:
            tasks = page.get("tasks")
            account = page.get("instagram_business_account")
            page_id = identifier(page.get("id"))
            if (not page_id or not isinstance(account, dict) or not isinstance(tasks, list)
                    or not {"CREATE_CONTENT", "ANALYZE", "MESSAGING"}.issubset(t for t in tasks if isinstance(t, str))):
                continue
            assets.append({**account, "page_id": page_id, "access_token": token(page)})
    choices = {}
    for asset in assets:
        account_id, username = identifier(asset.get("id")), asset.get("username")
        if not account_id or not isinstance(username, str) or not username.strip():
            continue
        page_id = asset.get("page_id")
        if any(not (targets & ({page_id} if scope in PAGE_SCOPES else {account_id, page_id}))
               for scope, targets in restrictions.items()):
            continue
        if account_id in choices:
            raise HTTPException(400, "Meta returned ambiguous Instagram account access.")
        selection = dict(credentials)
        if method == "facebook_page":
            selection.update(access_token=asset["access_token"], page_id=asset["page_id"])
        choices[account_id] = {"name": username[:255], "credentials": selection}
    if not choices:
        raise HTTPException(400, {"code": "no_eligible_asset", "message": "No eligible Instagram professional account was shared."})
    return {"choices": choices, "scopes": scopes, "expires": expires.isoformat() if expires else None}
