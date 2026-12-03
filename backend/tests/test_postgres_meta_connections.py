import os
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import text
from cryptography.fernet import Fernet

from app import meta_connections as meta
from test_postgres_self_service import (
    ORIGIN_HEADERS, PASSWORD, account_stack, client, register,
)


pytestmark = pytest.mark.skipif(not os.getenv("TEST_DATABASE_URL"), reason="requires PostgreSQL")


@pytest.fixture
def meta_stack(account_stack, monkeypatch):
    engine, mailbox = account_stack
    monkeypatch.setenv("META_CLIENT_ID", "ci-facebook-app")
    monkeypatch.setenv("META_CLIENT_SECRET", "ci-facebook-secret")
    monkeypatch.setenv("META_REDIRECT_URI", "https://dev.marketing.goodmorning.mx/workspace/channels/oauth/")
    monkeypatch.setenv("META_FB_LOGIN_CONFIG_ID", "ci-login-config")
    monkeypatch.setenv("META_IG_CLIENT_ID", "ci-instagram-app")
    monkeypatch.setenv("META_IG_CLIENT_SECRET", "ci-instagram-secret")
    monkeypatch.setenv("META_IG_REDIRECT_URI", "https://dev.marketing.goodmorning.mx/workspace/channels/oauth/")
    monkeypatch.setenv("META_TOKEN_ENCRYPTION_KEY", Fernet.generate_key().decode())
    browsers = []
    workspaces = []
    for n in range(2):
        email = f"meta-oauth-{uuid4().hex[:8]}-{n}@example.net"
        register(mailbox, email)
        browser = client()
        assert browser.post("/auth/session/login", headers=ORIGIN_HEADERS,
                            json={"email": email, "password": PASSWORD}).status_code == 200
        browsers.append(browser)
        workspaces.append(browser.get("/auth/session/me").json()["organization_id"])
    try:
        yield engine, browsers[0], browsers[1], workspaces[0], workspaces[1]
    finally:
        for browser in browsers:
            browser.close()


def started(browser, platform="facebook", method=None):
    query = f"?method={method}" if method else ""
    response = browser.post(f"/workspace/meta/connections/{platform}/start{query}", headers=ORIGIN_HEADERS, json={})
    assert response.status_code == 200, response.text
    result = response.json()
    query = parse_qs(urlsplit(result["authorization_url"]).query)
    if platform == "facebook":
        assert query["config_id"] == ["ci-login-config"]
        assert set(query["scope"][0].split(",")) == set(meta.FB_SCOPES)
    return result["state"]


def facebook_provider(url, data=None, *, bearer=None):
    if "/oauth/access_token" in url:
        return {"access_token": "short-fb" if "grant_type" not in url else "long-fb"}
    if "/me/permissions" in url:
        return {"data": [{"permission": scope, "status": "granted"} for scope in meta.FB_SCOPES]}
    if "/me/accounts?" in url:
        assert bearer == "long-fb"
        assert "access_token" not in parse_qs(urlsplit(url).query)
        return {"data": [{"id": "801", "name": "Pilot Page", "access_token": "page-token",
                          "tasks": ["CREATE_CONTENT", "MESSAGING"]}]}
    raise AssertionError("unexpected provider request")


def test_facebook_code_and_page_selection_are_single_use_and_workspace_bound(meta_stack, monkeypatch):
    engine, owner, other, workspace, _ = meta_stack
    monkeypatch.setattr(meta, "_provider_json", facebook_provider)
    state = started(owner)
    body = {"platform": "facebook", "state": state, "code": "synthetic-code"}
    wrong_workspace = other.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS, json=body)
    assert wrong_workspace.status_code == 400
    exchanged = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS, json=body)
    assert exchanged.status_code == 200, exchanged.text
    assert exchanged.json()["pages"] == [{"id": "801", "name": "Pilot Page"}]
    assert owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS, json=body).status_code == 400

    selection = {"state": state, "page_id": "801"}
    assert other.post("/workspace/meta/connections/facebook/pages", headers=ORIGIN_HEADERS, json=selection).status_code == 400
    connected = owner.post("/workspace/meta/connections/facebook/pages", headers=ORIGIN_HEADERS, json=selection)
    assert connected.status_code == 200, connected.text
    assert owner.post("/workspace/meta/connections/facebook/pages", headers=ORIGIN_HEADERS, json=selection).status_code == 400
    with engine.begin() as db:
        row = db.execute(text("SELECT workspace_id, brand_id, platform, token_ciphertext, status FROM platform_connections WHERE workspace_id=:workspace"),
                         {"workspace": workspace}).mappings().one()
    assert row["brand_id"] is None and row["platform"] == "facebook" and row["status"] == "connected"
    assert "page-token" not in row["token_ciphertext"]
    connection_id = owner.get("/workspace/meta/connections").json()["connections"][0]["id"]
    pending = started(owner)
    pending_body = {"platform": "facebook", "state": pending, "code": "synthetic-code-after-connect"}
    assert owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS, json=pending_body).status_code == 200
    assert owner.delete(f"/workspace/meta/connections/{connection_id}", headers=ORIGIN_HEADERS).status_code == 200
    assert owner.post("/workspace/meta/connections/facebook/pages", headers=ORIGIN_HEADERS,
                      json={"state": pending, "page_id": "801"}).status_code == 400
    after = owner.get("/workspace/meta/connections").json()["connections"][0]
    assert after["status"] == "disconnected"
    with engine.begin() as db:
        assert db.execute(text("SELECT token_ciphertext FROM platform_connections WHERE id=:id"), {"id": connection_id}).scalar_one() is None


def test_consumed_state_expiry_and_incomplete_facebook_scopes(meta_stack, monkeypatch):
    engine, owner, _, _, _ = meta_stack
    monkeypatch.setattr(meta, "_provider_json", facebook_provider)
    expired_state = started(owner)
    with engine.begin() as db:
        db.execute(text("UPDATE meta_oauth_states SET expires_at=now()-interval '1 second' WHERE state_digest=:digest"),
                   {"digest": __import__("hashlib").sha256(expired_state.encode()).hexdigest()})
    expired = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS,
                         json={"platform": "facebook", "state": expired_state, "code": "expired-code"})
    assert expired.status_code == 400

    state = started(owner)
    def missing_permissions(url, data=None, *, bearer=None):
        if "/oauth/access_token" in url:
            return {"access_token": "synthetic"}
        if "/me/permissions" in url:
            return {"data": [{"permission": "pages_show_list", "status": "granted"}]}
        raise AssertionError("must reject before Page enumeration")
    monkeypatch.setattr(meta, "_provider_json", missing_permissions)
    body = {"platform": "facebook", "state": state, "code": "synthetic-code"}
    assert owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS, json=body).status_code == 400
    assert owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS, json=body).status_code == 400


def test_facebook_rejects_permissions_outside_the_authorized_set(meta_stack, monkeypatch):
    _, owner, _, _, _ = meta_stack
    state = started(owner)

    def provider(url, data=None, *, bearer=None):
        result = facebook_provider(url, data, bearer=bearer)
        if "/me/permissions" in url:
            result["data"].append({"permission": "pages_messaging", "status": "granted"})
        return result

    monkeypatch.setattr(meta, "_provider_json", provider)
    result = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS,
                       json={"platform": "facebook", "state": state, "code": "synthetic-extra-permission"})
    assert result.status_code == 400
    assert result.json()["detail"]["code"] == "permissions_unsupported"


def test_instagram_missing_scopes_is_rejected_and_state_is_consumed(meta_stack, monkeypatch):
    _, owner, _, _, _ = meta_stack
    state = started(owner, "instagram")
    monkeypatch.setattr(meta, "_provider_json", lambda url, data=None: {"data": [{"access_token": "short-ig", "user_id": "991"}]})
    body = {"platform": "instagram", "state": state, "code": "synthetic-code"}
    assert owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS, json=body).status_code == 400
    assert owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS, json=body).status_code == 400


def test_instagram_business_login_scopes_exchange_and_v27_profile_readback(meta_stack, monkeypatch):
    engine, owner, _, workspace, _ = meta_stack
    state = started(owner, "instagram")
    calls = []
    def provider(url, data=None):
        calls.append((url, data))
        if "api.instagram.com/oauth/access_token" in url:
            return {"data": [{"access_token": "short-ig", "user_id": "991", "permissions": list(meta.IG_SCOPES)}]}
        if "graph.instagram.com/access_token?" in url:
            return {"access_token": "long-ig", "expires_in": 5184000}
        if "graph.instagram.com/v27.0/me?" in url:
            return {"user_id": "991", "username": "pilot_creator"}
        raise AssertionError("unexpected provider request")
    monkeypatch.setattr(meta, "_provider_json", provider)
    body = {"platform": "instagram", "state": state, "code": "synthetic-code"}
    connected = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS, json=body)
    assert connected.status_code == 200, connected.text
    assert "graph.facebook.com" not in " ".join(url for url, _ in calls)
    assert any("v27.0/me" in url for url, _ in calls)
    assert owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS, json=body).status_code == 400
    with engine.begin() as db:
        row = db.execute(text("SELECT name, status, scopes, token_ciphertext, token_expires_at FROM platform_connections WHERE workspace_id=:workspace AND platform='instagram'"),
                         {"workspace": workspace}).mappings().one()
    assert row["name"] == "pilot_creator" and row["status"] == "connected"
    assert set(row["scopes"]) == set(meta.IG_SCOPES)
    assert "long-ig" not in row["token_ciphertext"] and row["token_expires_at"] is not None


def test_dev_page_linked_rejection_is_available_as_owner_scoped_sanitized_diagnostic(meta_stack, monkeypatch):
    _, owner, other, _, _ = meta_stack
    from types import SimpleNamespace
    from app import instagram_onboarding

    dev_settings = lambda: SimpleNamespace(app_env="dev", allowed_origins=["https://dev.marketing.goodmorning.mx"])
    monkeypatch.setattr(meta, "get_settings", dev_settings)
    monkeypatch.setattr(instagram_onboarding, "get_settings", dev_settings)
    monkeypatch.setattr(meta.meta_settings, "operator_allowed", lambda email: True)
    monkeypatch.setenv("META_IG_PAGE_LOGIN_CONFIG_ID", "ci-linked-page")
    expected = instagram_onboarding.INSTAGRAM_SCOPES | instagram_onboarding.PAGE_SCOPES
    response_state = {"extra": "synthetic_extra_permission", "tasks": ["CREATE_CONTENT", "ANALYZE", "MESSAGING"]}

    def provider(url, data=None, *, bearer=None):
        parsed = urlsplit(url)
        query = parse_qs(parsed.query)
        if "code" in query:
            return {"access_token": "short-page-ig" if query["code"] == ["synthetic-instagram-code"] else "short-fb"}
        if query.get("grant_type") == ["fb_exchange_token"]:
            token = query.get("fb_exchange_token", [""])[0]
            return {"access_token": "long-fb" if token == "short-fb" else "long-page-ig"}
        if parsed.path.endswith("/me/permissions"):
            return {"data": [{"permission": scope, "status": "granted"} for scope in meta.FB_SCOPES]}
        if parsed.path.endswith("/801"):
            assert bearer in {"long-page-ig", "synthetic-page-token"}
            query = parse_qs(parsed.query)
            assert query["fields"] == ["id,instagram_business_account{id,username}"]
            return {"id": "801", "instagram_business_account": {"id": "912", "username": "synthetic_linked"}}
        if parsed.path.endswith("/me/accounts"):
            query = parse_qs(parsed.query)
            if bearer == "long-fb":
                assert query["fields"] == ["id,name,access_token,tasks"]
                return {"data": [{"id": "801", "name": "GoodMarketing",
                                  "access_token": "synthetic-page-token",
                                  "tasks": ["CREATE_CONTENT", "ANALYZE", "MESSAGING"]}]}
            assert bearer == "long-page-ig"
            assert query["fields"] == ["id,tasks"]
            mode = response_state.get("task_lookup_mode")
            if mode == "provider_failure":
                raise HTTPException(502, "synthetic provider failure")
            if mode == "pagination_incomplete":
                return {"data": [], "paging": {"next": "synthetic-next", "cursors": {"after": "cursor" + str(query.get("after", ["0"])[0])}}}
            if mode == "pagination_malformed":
                return {"data": [], "paging": {"next": "synthetic-next"}}
            if mode == "page_not_found":
                return {"data": []}
            task_row = {"id": "801"}
            if mode != "tasks_missing":
                task_row["tasks"] = response_state["tasks"]
            return {"data": [task_row]}
        if parsed.path.endswith("/debug_token"):
            return {"data": {"is_valid": True, "app_id": "ci-facebook-app",
                             "scopes": sorted(expected | ({response_state["extra"]} if response_state["extra"] else set()))}}
        raise AssertionError("unexpected provider request")

    monkeypatch.setattr(meta, "_provider_json", provider)
    facebook_state = started(owner)
    facebook_oauth = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS,
                                json={"platform": "facebook", "state": facebook_state, "code": "synthetic-facebook-code"})
    assert facebook_oauth.status_code == 200
    facebook_connected = owner.post("/workspace/meta/connections/facebook/pages", headers=ORIGIN_HEADERS,
                                    json={"state": facebook_state, "page_id": "801"})
    assert facebook_connected.status_code == 200

    state = started(owner, "instagram", "facebook_page")
    rejected = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS,
                          json={"platform": "instagram", "state": state, "code": "synthetic-instagram-code"})
    assert rejected.status_code == 400
    assert rejected.json()["detail"]["code"] == "permissions_unsupported"

    diagnostic = owner.get("/workspace/meta/connections/instagram-diagnostic", headers=ORIGIN_HEADERS)
    assert diagnostic.status_code == 200
    assert diagnostic.json() == {"error_category": "permissions_unsupported", "recognized": [], "unknown_count": 1}
    assert diagnostic.headers["cache-control"] == "private, no-store"
    assert other.get("/workspace/meta/connections/instagram-diagnostic", headers=ORIGIN_HEADERS).status_code == 404
    monkeypatch.setattr(meta.meta_settings, "operator_allowed", lambda email: False)
    assert owner.get("/workspace/meta/connections/instagram-diagnostic", headers=ORIGIN_HEADERS).status_code == 404
    monkeypatch.setattr(meta.meta_settings, "operator_allowed", lambda email: True)

    response_state.update(extra=None, tasks=["CREATE_CONTENT", "MESSAGING"])
    no_account_state = started(owner, "instagram", "facebook_page")
    no_account = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS,
                            json={"platform": "instagram", "state": no_account_state,
                                  "code": "synthetic-instagram-code"})
    assert no_account.status_code == 400
    assert no_account.json()["detail"]["code"] == "no_eligible_asset"
    no_account_diagnostic = owner.get("/workspace/meta/connections/instagram-diagnostic", headers=ORIGIN_HEADERS)
    assert no_account_diagnostic.status_code == 200
    assert no_account_diagnostic.json() == {
        "error_category": "no_eligible_asset", "recognized": [], "unknown_count": None,
        "asset_counts": {"pages_returned": 1, "pages_with_linked_instagram": 1,
                          "pages_with_required_tasks": 0, "accounts_with_valid_profile": 0,
                          "accounts_after_scope_targets": 0},
        "page_task_lookup": {"request_failed": False, "pagination_incomplete": False,
                             "pagination_malformed": False, "matching_page_found": True,
                             "pages_examined": 1, "tasks_present": True, "tasks_is_list": True,
                             "malformed_task_count": 0, "recognized_tasks": ["CREATE_CONTENT", "MESSAGING"],
                             "unrecognized_task_count": 0, "create_content_present": True,
                             "analyze_present": False, "messaging_present": True},
    }

    cases = [
        ("provider_failure", {"request_failed": True, "pagination_incomplete": False, "pagination_malformed": False}),
        ("pagination_incomplete", {"request_failed": False, "pagination_incomplete": True, "pagination_malformed": False}),
        ("pagination_malformed", {"request_failed": False, "pagination_incomplete": False, "pagination_malformed": True}),
        ("page_not_found", {"request_failed": False, "pagination_incomplete": False, "pagination_malformed": False,
                             "matching_page_found": False, "pages_examined": 0}),
        ("tasks_missing", {"request_failed": False, "pagination_incomplete": False, "pagination_malformed": False,
                            "matching_page_found": True, "pages_examined": 1, "tasks_present": False,
                            "tasks_is_list": False, "malformed_task_count": 0, "recognized_tasks": [],
                            "unrecognized_task_count": 0, "create_content_present": False,
                            "analyze_present": False, "messaging_present": False}),
    ]
    for mode, expected_lookup in cases:
        response_state.update(extra=None, tasks=["CREATE_CONTENT", "ANALYZE", "MESSAGING"], task_lookup_mode=mode)
        state = started(owner, "instagram", "facebook_page")
        result = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS,
                            json={"platform": "instagram", "state": state, "code": "synthetic-instagram-code"})
        expected_status = 502 if mode in {"provider_failure", "pagination_incomplete", "pagination_malformed"} else 400
        assert result.status_code == expected_status
        diagnostic = owner.get("/workspace/meta/connections/instagram-diagnostic", headers=ORIGIN_HEADERS)
        assert diagnostic.status_code == 200
        lookup = diagnostic.json()["page_task_lookup"]
        assert {key: lookup[key] for key in expected_lookup} == expected_lookup
        assert all(not isinstance(value, (str, list)) or key in {"recognized_tasks"}
                   for key, value in lookup.items())
        assert diagnostic.headers["cache-control"] == "private, no-store"

    response_state.update(task_lookup_mode=None, tasks=["CREATE_CONTENT", "PROFILE_PLUS_ANALYZE", "UNKNOWN_TASK", 42])
    state = started(owner, "instagram", "facebook_page")
    malformed = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS,
                           json={"platform": "instagram", "state": state, "code": "synthetic-instagram-code"})
    assert malformed.status_code == 400
    lookup = owner.get("/workspace/meta/connections/instagram-diagnostic", headers=ORIGIN_HEADERS).json()["page_task_lookup"]
    assert lookup["tasks_present"] is True and lookup["tasks_is_list"] is True
    assert lookup["malformed_task_count"] == 1 and lookup["unrecognized_task_count"] == 1
    assert lookup["recognized_tasks"] == ["CREATE_CONTENT", "PROFILE_PLUS_ANALYZE"]
    assert lookup["analyze_present"] is False
    facebook = owner.get("/workspace/meta/connections", headers=ORIGIN_HEADERS).json()["connections"]
    assert [(row["platform"], row["remote_account_id"], row["name"]) for row in facebook] == [
        ("facebook", "801", "GoodMarketing")
    ]


def _verified_facebook_page_callback(owner, provider_options, monkeypatch):
    from datetime import datetime, timedelta, timezone

    from app import instagram_onboarding

    expected_ig = instagram_onboarding.INSTAGRAM_SCOPES | instagram_onboarding.PAGE_SCOPES
    now_expiry = int((datetime.now(timezone.utc) + timedelta(days=2)).timestamp())
    page_metadata = {"app_id": "ci-facebook-app", "type": "PAGE", "profile_id": "801",
                     "user_id": "301", "is_valid": True, "expires_at": now_expiry,
                     "data_access_expires_at": now_expiry, "scopes": list(meta.FB_SCOPES)}
    page_metadata.update(provider_options.get("page_metadata", {}))
    facebook_tasks = provider_options.get("facebook_tasks", ["CREATE_CONTENT", "ANALYZE", "MESSAGING"])
    role_rows = provider_options.get("role_rows", [])
    granular = provider_options.get("granular_scopes")

    def provider(url, data=None, *, bearer=None):
        parsed = urlsplit(url)
        query = parse_qs(parsed.query)
        path = parsed.path.removeprefix("/v27.0/")
        if path == "oauth/access_token":
            code = query.get("code", [None])[0]
            if code == "synthetic-facebook-code":
                return {"access_token": "short-fb"}
            if code == "synthetic-instagram-code":
                return {"access_token": "short-ig"}
            if query.get("grant_type") == ["fb_exchange_token"]:
                return {"access_token": "long-fb" if query.get("fb_exchange_token") == ["short-fb"] else "long-page-ig"}
        if path == "me/permissions":
            return {"data": [{"permission": scope, "status": "granted"} for scope in meta.FB_SCOPES]}
        if path == "me/accounts":
            if bearer == "long-fb":
                return {"data": [{"id": "801", "name": "GoodMarketing", "access_token": "page-token",
                                  "tasks": facebook_tasks}]}
            if bearer == "long-page-ig":
                return {"data": role_rows}
        if path == "801":
            return {"id": "801", "instagram_business_account": {"id": "912", "username": "usegoodmarketing"}}
        if path == "debug_token":
            token = query.get("input_token", [None])[0]
            if token == "page-token":
                if provider_options.get("page_metadata_failure"):
                    raise HTTPException(502, "synthetic metadata failure")
                return {"data": page_metadata}
            data = {"app_id": "ci-facebook-app", "is_valid": True, "user_id": "301",
                    "scopes": sorted(expected_ig)}
            if granular is not None:
                data["granular_scopes"] = granular
            return {"data": data}
        raise AssertionError("unexpected provider request")

    monkeypatch.setattr(meta, "_provider_json", provider)

    state = started(owner)
    facebook = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS,
                          json={"platform": "facebook", "state": state, "code": "synthetic-facebook-code"})
    assert facebook.status_code == 200
    selected = owner.post("/workspace/meta/connections/facebook/pages", headers=ORIGIN_HEADERS,
                          json={"state": state, "page_id": "801"})
    assert selected.status_code == 200

    instagram_state = started(owner, "instagram", "facebook_page")
    instagram = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS,
                           json={"platform": "instagram", "state": instagram_state,
                                 "code": "synthetic-instagram-code"})
    return instagram_state, instagram


def test_empty_instagram_role_edge_accepts_exact_verified_facebook_page_grant(meta_stack, monkeypatch):
    from types import SimpleNamespace

    engine, owner, _, workspace, _ = meta_stack
    from app import instagram_onboarding

    dev_settings = lambda: SimpleNamespace(app_env="dev", allowed_origins=["https://dev.marketing.goodmorning.mx"])
    monkeypatch.setattr(meta, "get_settings", dev_settings)
    monkeypatch.setattr(instagram_onboarding, "get_settings", dev_settings)
    monkeypatch.setattr(meta.meta_settings, "operator_allowed", lambda email: True)
    monkeypatch.setenv("META_IG_PAGE_LOGIN_CONFIG_ID", "ci-linked-page")
    state, callback = _verified_facebook_page_callback(owner, {}, monkeypatch)
    assert callback.status_code == 200
    assert callback.json()["accounts"] == [{"id": "912", "name": "usegoodmarketing"}]
    selected = owner.post("/workspace/meta/connections/instagram/accounts", headers=ORIGIN_HEADERS,
                          json={"state": state, "account_id": "912"})
    assert selected.status_code == 200
    with engine.begin() as db:
        row = db.execute(text("""SELECT token_ciphertext, scopes, onboarding_method
            FROM platform_connections WHERE workspace_id=:workspace AND platform='instagram'"""),
            {"workspace": workspace}).mappings().one()
    credential = meta._open(row["token_ciphertext"])
    assert row["onboarding_method"] == "facebook_page"
    assert set(row["scopes"]) == set(instagram_onboarding.INSTAGRAM_SCOPES | instagram_onboarding.PAGE_SCOPES)
    assert credential["page_id"] == "801" and credential["access_token"] == "page-token"
    assert "facebook_grant_ref" not in credential
    connections = owner.get("/workspace/meta/connections").json()["connections"]
    assert {(item["platform"], item["name"]) for item in connections} == {
        ("facebook", "GoodMarketing"), ("instagram", "usegoodmarketing")}


@pytest.mark.parametrize("options,expected_flags", [
    ({"page_metadata": {"user_id": "302"}}, {"page_token_metadata_checked": True, "page_token_metadata_verified": False}),
    ({"page_metadata": {"profile_id": "802"}}, {"page_token_metadata_checked": True, "page_token_metadata_verified": False}),
    ({"page_metadata": {"app_id": "other-app"}}, {"page_token_metadata_checked": True, "page_token_metadata_verified": False}),
    ({"page_metadata": {"expires_at": 1}}, {"page_token_metadata_checked": True, "page_token_metadata_verified": False}),
    ({"page_metadata": {"data_access_expires_at": None}},
     {"page_token_metadata_checked": True, "page_token_metadata_verified": False}),
    ({"page_metadata_failure": True}, {"page_token_metadata_checked": False, "page_token_metadata_verified": False}),
    ({"page_metadata": {"scopes": ["pages_show_list", "pages_read_engagement"]}},
     {"page_token_metadata_checked": True, "page_token_metadata_verified": False}),
    ({"facebook_tasks": ["CREATE_CONTENT", "MESSAGING"]},
     {"facebook_analyze_proof": False, "page_token_metadata_checked": False}),
    ({"role_rows": [{"id": "802", "tasks": ["CREATE_CONTENT", "ANALYZE", "MESSAGING"]}]},
     {"matching_page_found": False}),
    ({"role_rows": [{"id": "801", "tasks": ["CREATE_CONTENT", "MESSAGING"]}]},
     {"matching_page_found": True}),
    ({"granular_scopes": [{"scope": "pages_show_list", "target_ids": ["802"]}]},
     {"page_token_metadata_verified": True, "scope_targets_allow_asset": False,
      "fallback_applied": False}),
])
def test_empty_role_edge_fallback_rejects_unverified_or_conflicting_evidence(meta_stack, monkeypatch, options, expected_flags):
    from types import SimpleNamespace

    _, owner, _, _, _ = meta_stack
    from app import instagram_onboarding

    dev_settings = lambda: SimpleNamespace(app_env="dev", allowed_origins=["https://dev.marketing.goodmorning.mx"])
    monkeypatch.setattr(meta, "get_settings", dev_settings)
    monkeypatch.setattr(instagram_onboarding, "get_settings", dev_settings)
    monkeypatch.setattr(meta.meta_settings, "operator_allowed", lambda email: True)
    monkeypatch.setenv("META_IG_PAGE_LOGIN_CONFIG_ID", "ci-linked-page")
    state, callback = _verified_facebook_page_callback(owner, options, monkeypatch)
    assert callback.status_code == 400
    assert callback.json()["detail"]["code"] == "no_eligible_asset"
    diagnostic = owner.get("/workspace/meta/connections/instagram-diagnostic", headers=ORIGIN_HEADERS)
    assert diagnostic.status_code == 200
    lookup = diagnostic.json()["page_task_lookup"]
    for key, value in expected_flags.items():
        assert lookup[key] == value
    allowed_keys = {"request_failed", "pagination_incomplete", "pagination_malformed",
                    "matching_page_found", "pages_examined", "fallback_attempted",
                    "facebook_create_content_proof", "facebook_messaging_proof", "facebook_analyze_proof",
                    "page_token_metadata_checked", "page_token_metadata_verified",
                    "scope_targets_allow_asset", "fallback_applied", "analyze_present",
                    "create_content_present", "unrecognized_task_count", "malformed_task_count",
                    "messaging_present", "tasks_present", "tasks_is_list", "recognized_tasks"}
    assert set(lookup) <= allowed_keys
    for key, value in lookup.items():
        if key == "recognized_tasks":
            assert isinstance(value, list)
            assert all(isinstance(task, str) and task in instagram_onboarding.DIAGNOSTIC_PAGE_TASKS
                       for task in value)
        else:
            assert type(value) in {bool, int}


def test_empty_role_edge_fallback_pending_selection_rechecks_facebook_generation(meta_stack, monkeypatch):
    from types import SimpleNamespace

    engine, owner, _, workspace, _ = meta_stack
    from app import instagram_onboarding

    dev_settings = lambda: SimpleNamespace(app_env="dev", allowed_origins=["https://dev.marketing.goodmorning.mx"])
    monkeypatch.setattr(meta, "get_settings", dev_settings)
    monkeypatch.setattr(instagram_onboarding, "get_settings", dev_settings)
    monkeypatch.setenv("META_IG_PAGE_LOGIN_CONFIG_ID", "ci-linked-page")
    state, callback = _verified_facebook_page_callback(owner, {}, monkeypatch)
    assert callback.status_code == 200
    facebook_id = next(row["id"] for row in owner.get("/workspace/meta/connections").json()["connections"]
                       if row["platform"] == "facebook")
    disconnected = owner.delete(f"/workspace/meta/connections/{facebook_id}", headers=ORIGIN_HEADERS)
    assert disconnected.status_code == 200
    selected = owner.post("/workspace/meta/connections/instagram/accounts", headers=ORIGIN_HEADERS,
                          json={"state": state, "account_id": "912"})
    assert selected.status_code == 400
    assert selected.json()["detail"]["code"] == "state_expired"
    assert owner.post("/workspace/meta/connections/instagram/accounts", headers=ORIGIN_HEADERS,
                      json={"state": state, "account_id": "912"}).status_code == 400
    with engine.begin() as db:
        row = db.execute(text("SELECT count(*) FROM platform_connections WHERE workspace_id=:workspace AND platform='instagram'"),
                         {"workspace": workspace}).scalar_one()
    assert row == 0


def test_owner_membership_is_rechecked_and_expired_instagram_is_reconnect_required(meta_stack):
    engine, owner, _, workspace, _ = meta_stack
    with engine.begin() as db:
        db.execute(text("""INSERT INTO platform_connections (workspace_id, platform, remote_account_id, name, status,
          token_ciphertext, scopes, token_expires_at) VALUES (:workspace, 'instagram', '992', 'Old Creator',
          'connected', :ciphertext, :scopes, now()-interval '1 minute')"""),
          {"workspace": workspace, "ciphertext": meta._seal({"access_token": "old-ig"}), "scopes": list(meta.IG_SCOPES)})
    listed = owner.get("/workspace/meta/connections")
    assert listed.status_code == 200
    expired = next(item for item in listed.json()["connections"] if item["platform"] == "instagram")
    assert expired["status"] == "reconnect_required"
    user_id = owner.get("/auth/session/me").json()["user_id"]
    with engine.begin() as db:
        db.execute(text("UPDATE gm_auth_users SET is_active=false WHERE id=:user"), {"user": user_id})
    listed = owner.get("/workspace/meta/connections")
    assert listed.status_code == 403


def test_facebook_does_not_request_unapproved_insights_scope(meta_stack, monkeypatch):
    engine, owner, _, organization, _ = meta_stack
    url = "/workspace/meta/connections/facebook/start"
    monkeypatch.setenv("MARKETING_META_ANALYTICS_ENABLED", "true")
    response = owner.post(url, headers=ORIGIN_HEADERS, json={})
    assert set(parse_qs(urlsplit(response.json()["authorization_url"]).query)["scope"][0].split(",")) == set(meta.FB_SCOPES)
    state = response.json()["state"]

    def provider(url, data=None, *, bearer=None):
        result = facebook_provider(url, data, bearer=bearer)
        if "/me/accounts?" in url:
            result["data"][0]["tasks"].append("ANALYZE")
        return result

    monkeypatch.setattr(meta, "_provider_json", provider)
    result = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS,
                        json={"platform": "facebook", "state": state, "code": "synthetic-analytics-consent"})
    assert result.status_code == 200
    result = owner.post("/workspace/meta/connections/facebook/pages", headers=ORIGIN_HEADERS,
                        json={"state": state, "page_id": "801"})
    assert result.status_code == 200
    with engine.begin() as db:
        row = db.execute(text("""
            SELECT scopes,page_can_analyze FROM platform_connections WHERE workspace_id=:workspace
        """), {"workspace": organization}).one()
    assert set(meta.FB_SCOPES).issubset(row.scopes)
    assert "read_insights" not in row.scopes and row.page_can_analyze


def test_instagram_graph_paths_are_isolated_and_require_disconnect_to_switch(meta_stack, monkeypatch):
    from datetime import datetime, timezone
    from types import SimpleNamespace

    engine, owner, other, workspace, _ = meta_stack
    monkeypatch.setattr(meta, "get_settings", lambda: SimpleNamespace(
        app_env="dev", allowed_origins={"https://dev.marketing.goodmorning.mx"}))
    monkeypatch.setenv("META_IG_UNIFIED_LOGIN_CONFIG_ID", "ci-unified")
    monkeypatch.setenv("META_IG_PAGE_LOGIN_CONFIG_ID", "ci-linked-page")
    monkeypatch.delenv("META_IG_UNIFIED_MINIMAL_SCOPES_CONFIRMED", raising=False)
    base = "/workspace/meta/connections"
    assert owner.get(base).json()["instagram_methods"] == {"unified": False, "facebook_page": True}
    assert owner.post(base + "/instagram/start?method=unified", headers=ORIGIN_HEADERS).status_code == 503
    monkeypatch.setenv("META_IG_UNIFIED_MINIMAL_SCOPES_CONFIRMED", "true")
    now = datetime.now(timezone.utc)
    expires = int(now.timestamp()) + 3600
    mode = "unified"
    def provider(url, data=None, *, bearer=None):
        parsed = urlsplit(url)
        assert parsed.hostname == "graph.facebook.com"
        assert parsed.path.startswith("/v27.0/")
        path = parsed.path.removeprefix("/v27.0/")
        query = parse_qs(parsed.query)
        if path == "oauth/access_token":
            return {"access_token": "synthetic-" + mode}
        if path == "debug_token":
            assert bearer == "ci-facebook-app|ci-facebook-secret" and "access_token" not in query
            scopes = list(meta.instagram_onboarding.INSTAGRAM_SCOPES)
            if mode == "facebook_page":
                scopes += [*meta.instagram_onboarding.PAGE_SCOPES, "pages_manage_posts"]
            return {"data": {"app_id": "ci-facebook-app", "is_valid": True, "scopes": scopes, "expires_at": expires,
                             "type": "SYSTEM_USER" if mode == "unified" else "USER"}}
        if path == "me" and mode == "unified":
            assert bearer == "synthetic-unified" and "access_token" not in query
            assert query["fields"] == ["client_business_id"]
            return {"client_business_id": "2001"}
        if path == "me/assigned_instagram_accounts" and mode == "unified":
            return {"data": [{"id": "123", "username": "synthetic_portfolio"}]}
        if path == "801" and mode == "facebook_page":
            assert bearer == "synthetic-facebook_page" and "access_token" not in query
            assert query["fields"] == ["id,instagram_business_account{id,username}"]
            return {"id": "801",
                    "instagram_business_account": {"id": "124", "username": "synthetic_linked"}}
        if path == "me/accounts" and mode == "facebook_page":
            assert bearer == "synthetic-facebook_page" and "access_token" not in query
            assert query["fields"] == ["id,tasks"]
            return {"data": [{"id": "801", "tasks": ["CREATE_CONTENT", "ANALYZE", "MESSAGING"]}]}
        raise AssertionError("unexpected provider endpoint")
    monkeypatch.setattr(meta, "_provider_json", provider)

    def authorize(method, account_id):
        start = owner.post(base + "/instagram/start", params={"method": method}, headers=ORIGIN_HEADERS)
        assert start.status_code == 200, start.text
        url = urlsplit(start.json()["authorization_url"])
        assert url.hostname == "www.facebook.com" and "instagram_manage_messages" not in url.query
        state = start.json()["state"]
        payload = {"platform": "instagram", "code": "synthetic", "state": state}
        assert other.post(base + "/oauth", headers=ORIGIN_HEADERS, json=payload).status_code == 400
        result = owner.post(base + "/oauth", headers=ORIGIN_HEADERS, json=payload)
        assert result.status_code == 200, result.text
        assert [row["id"] for row in result.json()["accounts"]] == [account_id]
        assert "synthetic-page" not in result.text
        assert owner.post(base + "/oauth", headers=ORIGIN_HEADERS, json=payload).status_code == 400
        selected = {"state": state, "account_id": account_id}
        assert other.post(base + "/instagram/accounts", headers=ORIGIN_HEADERS, json=selected).status_code == 400
        assert owner.post(base + "/instagram/accounts", headers=ORIGIN_HEADERS,
                          json={**selected, "account_id": "125"}).status_code == 400
        return selected

    first = authorize("unified", "123")
    competing = authorize("unified", "123")
    assert owner.post(base + "/instagram/accounts", headers=ORIGIN_HEADERS, json=first).status_code == 200
    assert owner.post(base + "/instagram/accounts", headers=ORIGIN_HEADERS, json=first).status_code == 400
    assert owner.post(base + "/instagram/accounts", headers=ORIGIN_HEADERS, json=competing).status_code == 409
    assert owner.post(base + "/instagram/start?method=facebook_page", headers=ORIGIN_HEADERS).status_code == 409
    connection_id = owner.get(base).json()["connections"][0]["id"]
    assert other.delete(f"{base}/{connection_id}", headers=ORIGIN_HEADERS).status_code == 404
    assert owner.delete(f"{base}/{connection_id}", headers=ORIGIN_HEADERS).status_code == 200
    assert owner.post(base + "/instagram/accounts", headers=ORIGIN_HEADERS, json=competing).status_code == 400

    with engine.begin() as db:
        db.execute(text("""INSERT INTO platform_connections
          (workspace_id, platform, remote_account_id, name, status, token_ciphertext, scopes)
          VALUES (:workspace, 'facebook', '801', 'GoodMarketing', 'connected', :token, :scopes)"""),
          {"workspace": workspace, "token": meta._seal({"access_token": "preserved-facebook-token"}),
           "scopes": list(meta.FB_SCOPES)})
    mode = "facebook_page"
    second = authorize(mode, "124")
    assert owner.post(base + "/instagram/accounts", headers=ORIGIN_HEADERS, json=second).status_code == 200
    with engine.begin() as db:
        row = db.execute(text("SELECT * FROM platform_connections WHERE workspace_id=:workspace AND platform='instagram'"), {"workspace": workspace}).mappings().one()
        assert row["onboarding_method"] == mode and "synthetic-page" not in row["token_ciphertext"]
        assert meta.open_publish_token(row, now) == "preserved-facebook-token"
        assert meta.open_publish_token(row, now, purpose="insights_token") == "synthetic-facebook_page"
        assert meta.refresh_publish_token(row, now) is None
        facebook = db.execute(text("SELECT status, remote_account_id FROM platform_connections WHERE workspace_id=:workspace AND platform='facebook'"),
                              {"workspace": workspace}).mappings().one()
        assert facebook == {"status": "connected", "remote_account_id": "801"}
        db.execute(text("UPDATE platform_connections SET token_expires_at=now()-interval '1 second' WHERE id=:id"), {"id": row["id"]})
    instagram = next(row for row in owner.get(base).json()["connections"] if row["platform"] == "instagram")
    assert instagram["status"] == "reconnect_required"
    third = authorize(mode, "124")
    assert owner.post(base + "/instagram/accounts", headers=ORIGIN_HEADERS, json=third).status_code == 200


def test_instagram_start_uses_disconnect_lock(meta_stack, monkeypatch):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Event

    engine, owner, _, workspace, _ = meta_stack
    monkeypatch.setenv("META_IG_PAGE_LOGIN_CONFIG_ID", "ci-linked")
    original = meta._workspace_platform_lock
    waiting = Event()
    def observe(*args):
        waiting.set()
        return original(*args)
    monkeypatch.setattr(meta, "_workspace_platform_lock", observe)
    with ThreadPoolExecutor(max_workers=1) as pool:
        with engine.begin() as connection:
            connection.execute(text("SELECT pg_advisory_xact_lock(hashtext(:key)::bigint)"),
                               {"key": f"meta-connection:{workspace}:instagram"})
            attempt = pool.submit(owner.post, "/workspace/meta/connections/instagram/start?method=facebook_page",
                                  headers=ORIGIN_HEADERS)
            assert waiting.wait(5)
            assert not attempt.done()
            assert connection.scalar(text("SELECT count(*) FROM meta_oauth_states")) == 0
        assert attempt.result(timeout=5).status_code == 200


def test_facebook_page_discovery_follows_cursor_and_requires_disconnect_to_replace(meta_stack, monkeypatch):
    _, owner, other, _, _ = meta_stack
    base = "/workspace/meta/connections"

    def provider(url, data=None, *, bearer=None):
        if "/me/accounts?" not in url:
            return facebook_provider(url, data, bearer=bearer)
        assert bearer == "long-fb"
        query = parse_qs(urlsplit(url).query)
        assert "access_token" not in query
        if not query.get("after"):
            return {"data": [{"id": "801", "name": "First Page", "access_token": "first-page-token",
                              "tasks": ["CREATE_CONTENT", "MESSAGING"]}],
                    "paging": {"next": "https://graph.facebook.com/ignored", "cursors": {"after": "next-page"}}}
        assert query["after"] == ["next-page"]
        return {"data": [{"id": "802", "name": "Second Page", "access_token": "second-page-token",
                          "tasks": ["CREATE_CONTENT", "MESSAGING"]}]}

    monkeypatch.setattr(meta, "_provider_json", provider)

    def authorize():
        state = started(owner)
        response = owner.post(base + "/oauth", headers=ORIGIN_HEADERS,
                              json={"platform": "facebook", "state": state, "code": "synthetic"})
        assert response.status_code == 200, response.text
        assert response.json()["pages"] == [{"id": "801", "name": "First Page"}, {"id": "802", "name": "Second Page"}]
        assert "page-token" not in response.text
        return state

    def select(state, page):
        return owner.post(base + "/facebook/pages", headers=ORIGIN_HEADERS,
                          json={"state": state, "page_id": page})

    first, competitor = authorize(), authorize()
    assert select(first, "802").status_code == 200
    blocked = select(competitor, "801")
    assert blocked.status_code == 409 and blocked.json()["detail"]["code"] == "connection_conflict"
    assert owner.get(base).json()["connections"][0]["remote_account_id"] == "802"
    connection_id = owner.get(base).json()["connections"][0]["id"]
    assert other.delete(f"{base}/{connection_id}", headers=ORIGIN_HEADERS).status_code == 404
    assert select(competitor, "802").status_code == 200
    assert owner.delete(f"{base}/{connection_id}", headers=ORIGIN_HEADERS).status_code == 200
    assert select(authorize(), "801").status_code == 200


@pytest.mark.parametrize("method", ["unified", "facebook_page"])
def test_instagram_graph_start_requires_bound_readiness_and_rejects_expired_attempt(meta_stack, monkeypatch, method):
    from hashlib import sha256

    engine, owner, _, _, _ = meta_stack
    env = "META_IG_UNIFIED_LOGIN_CONFIG_ID" if method == "unified" else "META_IG_PAGE_LOGIN_CONFIG_ID"
    monkeypatch.delenv(env, raising=False)
    monkeypatch.setenv("META_IG_UNIFIED_MINIMAL_SCOPES_CONFIRMED", "true")
    url = f"/workspace/meta/connections/instagram/start?method={method}"
    assert owner.post(url, headers=ORIGIN_HEADERS).status_code == 503
    monkeypatch.setenv(env, "synthetic-config")
    result = owner.post(url, headers=ORIGIN_HEADERS)
    assert result.status_code == 200
    state = result.json()["state"]
    with engine.begin() as db:
        db.execute(text("UPDATE meta_oauth_states SET expires_at=now()-interval '1 second' WHERE state_digest=:digest"),
                   {"digest": sha256(state.encode()).hexdigest()})

    def unexpected_provider(*args, **kwargs):
        pytest.fail("Expired attempt reached Meta transport")

    monkeypatch.setattr(meta, "_provider_json", unexpected_provider)
    finish = owner.post("/workspace/meta/connections/oauth", headers=ORIGIN_HEADERS,
                        json={"platform": "instagram", "state": state, "code": "synthetic"})
    assert finish.status_code == 400 and finish.json()["detail"]["code"] == "state_expired"
