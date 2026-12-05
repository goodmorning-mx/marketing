"""Asset and credential discovery for Meta's Instagram Graph login configurations."""

import re
from datetime import datetime, timezone
from urllib.parse import urlencode

from fastapi import HTTPException

from app.config import get_settings

GRAPH = "https://graph.facebook.com/v27.0"
METHODS = ("unified", "facebook_page")
INSTAGRAM_SCOPES = {"instagram_basic", "instagram_content_publish", "instagram_manage_insights"}
PAGE_SCOPES = {"pages_show_list", "pages_read_engagement"}
DEFAULT_SCOPES = {"public_profile"}
# Meta may include the existing Facebook Page grant in the token inspection
# response for Page-linked Instagram authorization. This is safe to inherit only
# when the caller proves the same workspace already has that connected grant.
FACEBOOK_PAGE_INHERITED_SCOPES = {"pages_manage_posts"}
# These names may be reported to the DEV operator. They are still rejected.
DIAGNOSTIC_PERMISSIONS = {
    "ads_management", "ads_read", "business_management", "email", "instagram_manage_comments",
    "instagram_manage_messages", "leads_retrieval", "pages_manage_engagement", "pages_manage_metadata",
    "pages_manage_posts", "pages_messaging", "pages_read_user_content", "read_insights",
}
DIAGNOSTIC_PAGE_TASKS = {
    "MANAGE", "CREATE_CONTENT", "MODERATE", "MESSAGING", "ADVERTISE", "ANALYZE",
    "MODERATE_COMMUNITY", "PAGES_MESSAGING", "PAGES_MESSAGING_SUBSCRIPTIONS",
    "READ_PAGE_MAILBOXES", "VIEW_MONETIZATION_INSIGHTS", "MANAGE_LEADS",
    "PROFILE_PLUS_FULL_CONTROL", "PROFILE_PLUS_MANAGE", "PROFILE_PLUS_FACEBOOK_ACCESS",
    "PROFILE_PLUS_CREATE_CONTENT", "PROFILE_PLUS_MODERATE",
    "PROFILE_PLUS_MODERATE_DELEGATE_COMMUNITY", "PROFILE_PLUS_MESSAGING",
    "PROFILE_PLUS_ADVERTISE", "PROFILE_PLUS_ANALYZE", "PROFILE_PLUS_REVENUE",
    "PROFILE_PLUS_MANAGE_LEADS", "PROFILE_PLUS_CREATIVE_MANAGEMENT",
    "PROFILE_PLUS_CREATOR_MANAGEMENT", "GLOBAL_STRUCTURE_MANAGEMENT",
    "PROFILE_PLUS_GLOBAL_STRUCTURE_MANAGEMENT",
}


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


def bounded_assets(fetch, path, access, fields, diagnostic=None):
    rows, cursors, after = [], set(), None
    for page_number in range(4):
        query = {"fields": fields, "limit": 25}
        if after:
            query["after"] = after
        try:
            response = graph(fetch, path, bearer=access, **query)
        except HTTPException:
            if isinstance(diagnostic, dict):
                diagnostic["lookup_result"] = "provider_failure"
            raise
        data = response.get("data")
        if not isinstance(data, list) or len(data) > 25 or any(not isinstance(row, dict) for row in data):
            if isinstance(diagnostic, dict):
                diagnostic["lookup_result"] = "pagination_malformed"
            break
        rows.extend(data)
        paging = response.get("paging") or {}
        if not isinstance(paging, dict):
            if isinstance(diagnostic, dict):
                diagnostic["lookup_result"] = "pagination_malformed"
            break
        if not paging.get("next"):
            return rows
        cursor_data = paging.get("cursors")
        after = cursor_data.get("after") if isinstance(cursor_data, dict) else None
        if not isinstance(after, str) or not re.fullmatch(r"[A-Za-z0-9._~=-]{1,512}", after) or after in cursors:
            if isinstance(diagnostic, dict):
                diagnostic["lookup_result"] = "pagination_malformed"
            break
        cursors.add(after)
        if page_number == 3 and isinstance(diagnostic, dict):
            diagnostic["lookup_result"] = "pagination_incomplete"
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


def _inspect(fetch, access, client, secret, expected, method, inherited_scopes=()):
    debug = graph(fetch, "debug_token", input_token=access, bearer=f"{client}|{secret}").get("data")
    if not isinstance(debug, dict) or debug.get("is_valid") is not True or str(debug.get("app_id")) != client:
        raise HTTPException(400, "Meta did not return authorization for this configuration.")
    scopes = debug.get("scopes")
    if not isinstance(scopes, list) or any(not isinstance(scope, str) for scope in scopes) or not expected.issubset(scopes):
        raise HTTPException(400, {"code": "permissions_missing", "message": "Required Instagram permissions were not granted."})
    # Reject scopes beyond the user's approved Instagram and Page access.
    inherited = set(inherited_scopes) & FACEBOOK_PAGE_INHERITED_SCOPES if method == "facebook_page" else set()
    extras = set(scopes) - expected - DEFAULT_SCOPES - inherited
    if extras:
        detail = {"code": "permissions_unsupported", "message": "The Instagram configuration requested an unsupported permission."}
        if method == "facebook_page" and get_settings().app_env == "dev":
            detail["permission_diagnostic"] = {
                "recognized": sorted(extras & DIAGNOSTIC_PERMISSIONS),
                "unknown_count": len(extras - DIAGNOSTIC_PERMISSIONS),
            }
        raise HTTPException(400, detail)
    expiries = [x for field in ("expires_at", "data_access_expires_at") if (x := _expiry(debug, field))]
    restrictions = {}
    granular = debug.get("granular_scopes") or []
    if not isinstance(granular, list):
        raise HTTPException(502, "Meta returned invalid Instagram permission targets.")
    for item in granular:
        if not isinstance(item, dict) or item.get("scope") not in expected or "target_ids" not in item:
            continue
        targets = item["target_ids"]
        if not isinstance(targets, list) or any(identifier(target) is None for target in targets):
            raise HTTPException(502, "Meta returned invalid Instagram permission targets.")
        restrictions.setdefault(item["scope"], set()).update(map(str, targets))
    return sorted(expected), min(expiries, default=None), restrictions, identifier(debug.get("user_id"))


def _page_token_matches(fetch, access, client, secret, page_id, user_id):
    """Confirm a stored Page grant belongs to this app, Page, and consenting user."""
    try:
        response = graph(fetch, "debug_token", input_token=access, bearer=f"{client}|{secret}")
    except HTTPException:
        return False, False
    debug = response.get("data") if isinstance(response, dict) else None
    if not isinstance(debug, dict):
        return True, False
    expiry_fields = ("expires_at", "data_access_expires_at")
    now = datetime.now(timezone.utc).timestamp()
    expiries_valid = all(
        isinstance(debug.get(field), int) and not isinstance(debug.get(field), bool)
        and debug[field] >= 0 and (debug[field] == 0 or debug[field] > now)
        for field in expiry_fields
    )
    scopes = debug.get("scopes")
    valid = (
        debug.get("is_valid") is True and str(debug.get("app_id")) == client
        and debug.get("type") == "PAGE"
        and identifier(debug.get("profile_id")) == page_id
        and identifier(debug.get("user_id")) == user_id
        and isinstance(scopes, list) and all(isinstance(scope, str) for scope in scopes)
        and PAGE_SCOPES.issubset(scopes) and "pages_manage_posts" in scopes
        and expiries_valid
    )
    return True, valid


def discover(fetch, method, client, secret, config, redirect, code, inherited_scopes=(),
             asset_diagnostic=None, connected_page=None, stage_diagnostic=None,
             page_task_diagnostic=None):
    if method not in METHODS:
        raise HTTPException(400, "Unsupported Instagram authorization method.")
    expected = INSTAGRAM_SCOPES | (PAGE_SCOPES if method == "facebook_page" else set())
    if stage_diagnostic is not None:
        stage_diagnostic["stage"] = "token_exchange"
    access = token(graph(fetch, "oauth/access_token", client_id=client, client_secret=secret,
                         redirect_uri=redirect, code=code))
    if method == "facebook_page":
        access = token(graph(fetch, "oauth/access_token", grant_type="fb_exchange_token",
                             client_id=client, client_secret=secret, fb_exchange_token=access))
    if stage_diagnostic is not None:
        stage_diagnostic["stage"] = "permission_inspection"
    scopes, expires, restrictions, subject = _inspect(fetch, access, client, secret, expected, method, inherited_scopes)
    credentials = {"config_id": config}
    if method == "unified":
        business = identifier(graph(fetch, "me", bearer=access, fields="client_business_id").get("client_business_id"))
        if not business:
            raise HTTPException(400, {"code": "no_eligible_asset", "message": "No eligible Instagram business portfolio was shared."})
        credentials.update(access_token=access, insights_token=access, business_id=business)
        assets = bounded_assets(fetch, "me/assigned_instagram_accounts", access, "id,username")
    else:
        credentials["insights_token"] = access
        known_page_id = identifier(connected_page.get("id")) if isinstance(connected_page, dict) else None
        known_page_token = connected_page.get("access_token") if isinstance(connected_page, dict) else None
        use_connected_page = bool(known_page_id and isinstance(known_page_token, str) and known_page_token)
        fallback_ref = None
        if use_connected_page:
            if stage_diagnostic is not None:
                stage_diagnostic["stage"] = "connected_page_lookup"
            # Read the connected Page's Instagram link directly; Page `tasks`
            # is not a documented read field. Verify its role through the
            # documented /me/accounts edge using the same consent token.
            page = graph(fetch, known_page_id, bearer=access,
                         fields="id,instagram_business_account{id,username}")
            page_id = identifier(page.get("id")) if isinstance(page, dict) else None
            page = page if page_id == known_page_id else None
            if page is not None and isinstance(page.get("instagram_business_account"), dict):
                if stage_diagnostic is not None:
                    stage_diagnostic["stage"] = "page_discovery"
                page_task_rows = bounded_assets(fetch, "me/accounts", access, "id,tasks", page_task_diagnostic)
                matching_tasks = next((item for item in page_task_rows
                                       if identifier(item.get("id")) == known_page_id), None)
                if isinstance(page_task_diagnostic, dict):
                    if matching_tasks is None:
                        page_task_diagnostic.update({"lookup_result": "page_not_found",
                                                     "pages_examined": min(len(page_task_rows), 100)})
                    else:
                        task_values = matching_tasks.get("tasks")
                        recognized = sorted({value for value in task_values
                                             if isinstance(value, str) and value in DIAGNOSTIC_PAGE_TASKS}) if isinstance(task_values, list) else []
                        unknown_count = min(1000, sum(1 for value in task_values
                                                     if isinstance(value, str) and value not in DIAGNOSTIC_PAGE_TASKS)) if isinstance(task_values, list) else 0
                        page_task_diagnostic.update({
                            "lookup_result": "page_found",
                            "pages_examined": min(len(page_task_rows), 100),
                            "tasks_present": "tasks" in matching_tasks,
                            "tasks_is_list": isinstance(task_values, list),
                            "malformed_task_count": min(1000, sum(1 for value in task_values if not isinstance(value, str))) if isinstance(task_values, list) else 0,
                            "recognized_tasks": recognized,
                            "unrecognized_task_count": unknown_count,
                            "create_content_present": isinstance(task_values, list) and "CREATE_CONTENT" in task_values,
                            "analyze_present": isinstance(task_values, list) and "ANALYZE" in task_values,
                            "messaging_present": isinstance(task_values, list) and "MESSAGING" in task_values,
                        })
                if not page_task_rows:
                    grant = connected_page.get("grant_ref")
                    proof = isinstance(grant, dict)
                    account = page.get("instagram_business_account")
                    account_id = identifier(account.get("id")) if isinstance(account, dict) else None
                    targets_allow_asset = bool(account_id) and all(
                        targets & ({known_page_id} if scope in PAGE_SCOPES else {account_id, known_page_id})
                        for scope, targets in restrictions.items()
                    )
                    if isinstance(page_task_diagnostic, dict):
                        page_task_diagnostic.update({
                            "fallback_attempted": proof,
                            "facebook_create_content_proof": proof and grant.get("create_content") is True,
                            "facebook_messaging_proof": proof and grant.get("messaging") is True,
                            "facebook_analyze_proof": proof and grant.get("analyze") is True,
                            "page_token_metadata_checked": False,
                            "page_token_metadata_verified": False,
                            "scope_targets_allow_asset": targets_allow_asset,
                            "fallback_applied": False,
                        })
                    if (proof and grant.get("create_content") is True and grant.get("messaging") is True
                            and grant.get("analyze") is True and grant.get("scopes_verified") is True
                            and subject and isinstance(known_page_token, str) and known_page_token):
                        checked, verified = _page_token_matches(fetch, known_page_token, client, secret,
                                                               known_page_id, subject)
                        if isinstance(page_task_diagnostic, dict):
                            page_task_diagnostic["page_token_metadata_checked"] = checked
                            page_task_diagnostic["page_token_metadata_verified"] = verified
                        if checked and verified and targets_allow_asset:
                            fallback_ref = {"connection_id": grant["connection_id"],
                                            "generation": grant["generation"]}
                            matching_tasks = {"id": known_page_id,
                                              "tasks": ["CREATE_CONTENT", "ANALYZE", "MESSAGING"]}
                            if isinstance(page_task_diagnostic, dict):
                                page_task_diagnostic["fallback_applied"] = True
                pages = [{**page, "tasks": matching_tasks.get("tasks", [])
                          if matching_tasks is not None else []}]
            else:
                pages = [page] if page is not None else []
        else:
            if stage_diagnostic is not None:
                stage_diagnostic["stage"] = "page_discovery"
            pages = bounded_assets(fetch, "me/accounts", access, "id,tasks,access_token,instagram_business_account{id,username}")
        assets = []
        linked_pages, task_pages = 0, 0
        for page in pages:
            tasks = page.get("tasks")
            account = page.get("instagram_business_account")
            page_id = identifier(page.get("id"))
            if isinstance(account, dict):
                linked_pages += 1
            if (not page_id or use_connected_page and page_id != known_page_id
                    or not isinstance(account, dict) or not isinstance(tasks, list)):
                continue
            if not {"CREATE_CONTENT", "ANALYZE", "MESSAGING"}.issubset(t for t in tasks if isinstance(t, str)):
                continue
            task_pages += 1
            page_access = known_page_token if use_connected_page else token(page)
            asset = {**account, "page_id": page_id, "access_token": page_access}
            if use_connected_page and fallback_ref is not None:
                asset["facebook_grant_ref"] = fallback_ref
            assets.append(asset)
    choices = {}
    valid_profiles = 0
    for asset in assets:
        account_id, username = identifier(asset.get("id")), asset.get("username")
        if not account_id or not isinstance(username, str) or not username.strip():
            continue
        valid_profiles += 1
        page_id = asset.get("page_id")
        if any(not (targets & ({page_id} if scope in PAGE_SCOPES else {account_id, page_id}))
               for scope, targets in restrictions.items()):
            continue
        if account_id in choices:
            raise HTTPException(400, "Meta returned ambiguous Instagram account access.")
        selection = dict(credentials)
        if method == "facebook_page":
            selection.update(access_token=asset["access_token"], page_id=asset["page_id"])
            if isinstance(asset.get("facebook_grant_ref"), dict):
                selection["facebook_grant_ref"] = asset["facebook_grant_ref"]
        choices[account_id] = {"name": username[:255], "credentials": selection}
    if not choices:
        if method == "facebook_page" and isinstance(asset_diagnostic, dict):
            asset_diagnostic.update({
                "pages_returned": len(pages),
                "pages_with_linked_instagram": linked_pages,
                "pages_with_required_tasks": task_pages,
                "accounts_with_valid_profile": valid_profiles,
                "accounts_after_scope_targets": len(choices),
            })
        raise HTTPException(400, {"code": "no_eligible_asset", "message": "No eligible Instagram professional account was shared."})
    return {"choices": choices, "scopes": scopes, "expires": expires.isoformat() if expires else None}
