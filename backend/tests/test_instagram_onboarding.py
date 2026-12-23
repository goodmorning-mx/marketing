from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi import HTTPException

from app.instagram_onboarding import INSTAGRAM_SCOPES, discover


@pytest.mark.parametrize("change,message", [
    ({"scopes": ["instagram_basic"]}, "permissions"),
    ({"scopes": [*INSTAGRAM_SCOPES, "instagram_manage_messages"]}, "unsupported permission"),
    ({"expires_at": 1}, "expired"),
    ({"is_valid": False}, "authorization"),
    ({"app_id": "wrong-app"}, "authorization"),
    ({"granular_scopes": [{"scope": "instagram_content_publish", "target_ids": ["555"]}]}, "eligible"),
])
def test_unified_rejects_unapproved_grants(change, message):
    def fetch(url, *, bearer=None):
        path = urlsplit(url).path.removeprefix("/v27.0/")
        if path == "oauth/access_token":
            return {"access_token": "synthetic"}
        if path == "debug_token":
            assert bearer == "app|secret" and "access_token=" not in url
            return {"data": {"scopes": list(INSTAGRAM_SCOPES), "app_id": "app", "is_valid": True, **change}}
        if path == "me":
            assert bearer == "synthetic" and "synthetic" not in url
            return {"client_business_id": "123"}
        if path == "me/assigned_instagram_accounts":
            assert bearer == "synthetic" and "synthetic" not in url
            return {"data": [{"id": "999", "username": "synthetic"}]}
        raise AssertionError("unexpected Graph request")

    with pytest.raises(HTTPException, match=message):
        discover(fetch, "unified", "app", "secret", "configuration", "https://example.net/callback", "synthetic-code")


def test_page_linked_setup_rejects_missing_page_scope_before_asset_discovery():
    def fetch(url, *, bearer=None):
        path = urlsplit(url).path.removeprefix("/v27.0/")
        if path == "oauth/access_token":
            return {"access_token": "synthetic"}
        if path == "debug_token":
            return {"data": {"scopes": [*INSTAGRAM_SCOPES, "pages_show_list"],
                             "app_id": "app", "is_valid": True}}
        pytest.fail("Incomplete authorization reached Page discovery")

    with pytest.raises(HTTPException) as failure:
        discover(fetch, "facebook_page", "app", "secret", "configuration",
                 "https://example.net/callback", "synthetic-code")
    assert failure.value.detail["code"] == "permissions_missing"


@pytest.mark.parametrize("failure_path,expected_stage", [
    ("oauth", "token_exchange"),
    ("debug", "permission_inspection"),
    ("page", "page_discovery"),
])
def test_page_linked_failures_record_only_fixed_discovery_stage(failure_path, expected_stage):
    expected = INSTAGRAM_SCOPES | {"pages_show_list", "pages_read_engagement"}

    def fetch(url, *, bearer=None):
        path = urlsplit(url).path.removeprefix("/v27.0/")
        if path == "oauth/access_token":
            if failure_path == "oauth":
                raise HTTPException(502, "provider failure")
            return {"access_token": "synthetic"}
        if path == "debug_token":
            if failure_path == "debug":
                raise HTTPException(502, "provider failure")
            return {"data": {"scopes": sorted(expected), "app_id": "app", "is_valid": True}}
        if path == "me/accounts" and failure_path == "page":
            raise HTTPException(502, "provider failure")
        pytest.fail("unexpected Graph request")

    stage = {}
    with pytest.raises(HTTPException):
        discover(fetch, "facebook_page", "app", "secret", "configuration",
                 "https://example.net/callback", "synthetic-code", stage_diagnostic=stage)
    assert stage == {"stage": expected_stage}


def test_connected_page_lookup_failure_has_distinct_stage():
    expected = INSTAGRAM_SCOPES | {"pages_show_list", "pages_read_engagement"}

    def fetch(url, *, bearer=None):
        path = urlsplit(url).path.removeprefix("/v27.0/")
        if path == "oauth/access_token":
            return {"access_token": "synthetic"}
        if path == "debug_token":
            return {"data": {"scopes": sorted(expected), "app_id": "app", "is_valid": True}}
        if path == "201":
            raise HTTPException(502, "provider failure")
        pytest.fail("unexpected Graph request")

    stage = {}
    with pytest.raises(HTTPException):
        discover(fetch, "facebook_page", "app", "secret", "configuration",
                 "https://example.net/callback", "synthetic-code",
                 connected_page={"id": "201", "access_token": "existing-page-token"},
                 stage_diagnostic=stage)
    assert stage == {"stage": "connected_page_lookup"}


@pytest.mark.parametrize("extra_scope", [
    "instagram_manage_messages", "pages_manage_metadata", "pages_messaging", "business_management",
])
def test_page_linked_setup_rejects_unapproved_extra_scopes(extra_scope):
    def fetch(url, *, bearer=None):
        path = urlsplit(url).path.removeprefix("/v27.0/")
        if path == "oauth/access_token":
            return {"access_token": "synthetic"}
        if path == "debug_token":
            return {"data": {"scopes": [*INSTAGRAM_SCOPES, "pages_show_list", "pages_read_engagement", extra_scope],
                             "app_id": "app", "is_valid": True}}
        pytest.fail("Unapproved authorization reached Page discovery")

    with pytest.raises(HTTPException) as failure:
        discover(fetch, "facebook_page", "app", "secret", "configuration",
                 "https://example.net/callback", "synthetic-code")
    assert failure.value.detail["code"] == "permissions_unsupported"


def test_page_linked_setup_accepts_only_existing_facebook_page_grant():
    scopes = [*INSTAGRAM_SCOPES, "pages_show_list", "pages_read_engagement", "pages_manage_posts"]
    def fetch(url, *, bearer=None):
        path = urlsplit(url).path.removeprefix("/v27.0/")
        if path == "oauth/access_token":
            return {"access_token": "synthetic"}
        if path == "debug_token":
            return {"data": {"scopes": scopes, "app_id": "app", "is_valid": True}}
        if path == "me/accounts":
            return {"data": [{"id": "201", "tasks": ["CREATE_CONTENT", "ANALYZE", "MESSAGING"],
                              "access_token": "page-token",
                              "instagram_business_account": {"id": "124", "username": "synthetic_linked"}}]}
        pytest.fail("unexpected Graph request")

    with pytest.raises(HTTPException) as rejected:
        discover(fetch, "facebook_page", "app", "secret", "configuration",
                 "https://example.net/callback", "synthetic-code")
    assert rejected.value.detail["code"] == "permissions_unsupported"
    accepted = discover(fetch, "facebook_page", "app", "secret", "configuration",
                        "https://example.net/callback", "synthetic-code", {"pages_manage_posts"})
    assert accepted["scopes"] == sorted(INSTAGRAM_SCOPES | {"pages_show_list", "pages_read_engagement"})
    assert list(accepted["choices"]) == ["124"]
    scopes.append("business_management")
    with pytest.raises(HTTPException) as unrelated:
        discover(fetch, "facebook_page", "app", "secret", "configuration",
                 "https://example.net/callback", "synthetic-code",
                 {"pages_manage_posts", "business_management"})
    assert unrelated.value.detail["code"] == "permissions_unsupported"


def test_page_linked_asset_failure_records_only_bounded_counts():
    expected = INSTAGRAM_SCOPES | {"pages_show_list", "pages_read_engagement"}

    def fetch(url, *, bearer=None):
        path = urlsplit(url).path.removeprefix("/v27.0/")
        if path == "oauth/access_token":
            return {"access_token": "synthetic"}
        if path == "debug_token":
            return {"data": {"scopes": sorted(expected), "app_id": "app", "is_valid": True}}
        if path == "me/accounts":
            return {"data": [{"id": "201", "tasks": ["CREATE_CONTENT", "MESSAGING"],
                              "access_token": "page-token",
                              "instagram_business_account": {"id": "124", "username": "synthetic_linked"}}]}
        pytest.fail("unexpected Graph request")

    diagnostic = {}
    with pytest.raises(HTTPException) as failure:
        discover(fetch, "facebook_page", "app", "secret", "configuration",
                 "https://example.net/callback", "synthetic-code", asset_diagnostic=diagnostic)
    assert failure.value.detail["code"] == "no_eligible_asset"
    assert "asset_diagnostic" not in failure.value.detail
    assert diagnostic == {
        "pages_returned": 1,
        "pages_with_linked_instagram": 1,
        "pages_with_required_tasks": 0,
        "accounts_with_valid_profile": 0,
        "accounts_after_scope_targets": 0,
    }


def test_page_linked_discovery_uses_only_the_connected_workspace_page():
    expected = INSTAGRAM_SCOPES | {"pages_show_list", "pages_read_engagement"}
    page_id = "201"
    task_page_id = "201"

    def fetch(url, *, bearer=None):
        path = urlsplit(url).path.removeprefix("/v27.0/")
        if path == "oauth/access_token":
            return {"access_token": "synthetic"}
        if path == "debug_token":
            return {"data": {"scopes": sorted(expected), "app_id": "app", "is_valid": True}}
        if path == "201":
            assert bearer == "synthetic"
            query = parse_qs(urlsplit(url).query)
            assert query["fields"] == ["id,instagram_business_account{id,username}"]
            return {"id": page_id,
                    "instagram_business_account": {"id": "124", "username": "synthetic_linked"}}
        if path == "me/accounts":
            assert bearer == "synthetic"
            query = parse_qs(urlsplit(url).query)
            assert query["fields"] == ["id,tasks"]
            return {"data": [{"id": task_page_id, "tasks": ["CREATE_CONTENT", "ANALYZE", "MESSAGING"]}]}
        pytest.fail("unexpected Graph request")

    connected_page = {"id": "201", "access_token": "existing-page-token"}
    accepted = discover(fetch, "facebook_page", "app", "secret", "configuration",
                        "https://example.net/callback", "synthetic-code", connected_page=connected_page)
    assert list(accepted["choices"]) == ["124"]
    assert accepted["choices"]["124"]["credentials"]["access_token"] == "existing-page-token"

    page_id = "202"
    diagnostic = {}
    with pytest.raises(HTTPException) as failure:
        discover(fetch, "facebook_page", "app", "secret", "configuration",
                 "https://example.net/callback", "synthetic-code", asset_diagnostic=diagnostic,
                 connected_page=connected_page)
    assert failure.value.detail["code"] == "no_eligible_asset"
    assert diagnostic["pages_returned"] == 0


@pytest.mark.parametrize("page_response,task_page_id", [
    (None, "201"),
    ({"id": "201", "instagram_business_account": {"id": "124", "username": "synthetic_linked"}}, "202"),
    ({"id": "201", "instagram_business_account": {"id": "124", "username": "synthetic_linked"}}, "201"),
])
def test_connected_page_requires_matching_page_and_exact_edge_role(page_response, task_page_id):
    expected = INSTAGRAM_SCOPES | {"pages_show_list", "pages_read_engagement"}

    def fetch(url, *, bearer=None):
        path = urlsplit(url).path.removeprefix("/v27.0/")
        if path == "oauth/access_token":
            return {"access_token": "synthetic"}
        if path == "debug_token":
            return {"data": {"scopes": sorted(expected), "app_id": "app", "is_valid": True}}
        if path == "201":
            return page_response or {}
        if path == "me/accounts":
            assert page_response is not None and page_response.get("id") == "201"
            tasks = ["MESSAGING"] if page_response is not None and task_page_id == "201" else ["CREATE_CONTENT", "ANALYZE", "MESSAGING"]
            return {"data": [{"id": task_page_id, "tasks": tasks}]}
        pytest.fail("unexpected Graph request")

    diagnostic = {}
    with pytest.raises(HTTPException) as failure:
        discover(fetch, "facebook_page", "app", "secret", "configuration",
                 "https://example.net/callback", "synthetic-code", asset_diagnostic=diagnostic,
                 connected_page={"id": "201", "access_token": "existing-page-token"})
    assert failure.value.detail["code"] == "no_eligible_asset"
    assert diagnostic["accounts_after_scope_targets"] == 0


@pytest.mark.parametrize("mode,expected_result", [
    ("provider_failure", "provider_failure"),
    ("pagination_incomplete", "pagination_incomplete"),
    ("pagination_malformed", "pagination_malformed"),
    ("page_missing", "page_not_found"),
    ("tasks_missing", "page_found"),
    ("tasks_unrecognized", "page_found"),
])
def test_connected_page_task_lookup_diagnostics_are_bounded(mode, expected_result):
    from urllib.parse import parse_qs, urlsplit
    from fastapi import HTTPException

    expected = INSTAGRAM_SCOPES | {"pages_show_list", "pages_read_engagement"}
    page_task_diagnostic = {}

    def fetch(url, *, bearer=None):
        parsed = urlsplit(url)
        path = parsed.path.removeprefix("/v27.0/")
        query = parse_qs(parsed.query)
        if path == "oauth/access_token":
            return {"access_token": "synthetic"}
        if path == "debug_token":
            return {"data": {"scopes": sorted(expected), "app_id": "app", "is_valid": True}}
        if path == "201":
            return {"id": "201", "instagram_business_account": {"id": "124", "username": "synthetic"}}
        if path == "me/accounts":
            assert query["fields"] == ["id,tasks"] and query["limit"] == ["25"]
            if mode == "provider_failure":
                raise HTTPException(502, "provider failure")
            if mode == "pagination_incomplete":
                cursor = query.get("after", ["cursor"])[0] + "x"
                return {"data": [], "paging": {"next": "next", "cursors": {"after": cursor}}}
            if mode == "pagination_malformed":
                return {"data": [], "paging": {"next": "next"}}
            if mode == "page_missing":
                return {"data": []}
            if mode == "tasks_missing":
                return {"data": [{"id": "201"}]}
            return {"data": [{"id": "201", "tasks": ["PROFILE_PLUS_CREATE_CONTENT", "UNKNOWN", 4]}]}
        pytest.fail("unexpected Graph request")

    with pytest.raises(HTTPException):
        discover(fetch, "facebook_page", "app", "secret", "configuration",
                 "https://example.net/callback", "synthetic-code",
                 connected_page={"id": "201", "access_token": "existing-page-token"},
                 page_task_diagnostic=page_task_diagnostic)
    assert page_task_diagnostic["lookup_result"] == expected_result
    if mode == "page_missing":
        assert page_task_diagnostic["pages_examined"] == 0
    if mode == "tasks_missing":
        assert page_task_diagnostic["tasks_present"] is False
        assert page_task_diagnostic["tasks_is_list"] is False
    if mode == "tasks_unrecognized":
        assert page_task_diagnostic["recognized_tasks"] == ["PROFILE_PLUS_CREATE_CONTENT"]
        assert page_task_diagnostic["unrecognized_task_count"] == 1
        assert page_task_diagnostic["malformed_task_count"] == 1
        assert page_task_diagnostic["create_content_present"] is False


@pytest.mark.parametrize("metadata_change,eligible", [
    ({}, True),
    ({"type": "USER"}, False),
    ({"profile_id": "202"}, False),
    ({"user_id": "303"}, False),
    ({"app_id": "other-app"}, False),
    ({"expires_at": 1}, False),
    ({"scopes": ["pages_show_list", "pages_read_engagement"]}, False),
])
def test_empty_role_edge_uses_only_matching_verified_page_grant(metadata_change, eligible):
    from datetime import datetime, timedelta, timezone

    expected = INSTAGRAM_SCOPES | {"pages_show_list", "pages_read_engagement"}
    expires = int((datetime.now(timezone.utc) + timedelta(days=1)).timestamp())
    page_debug = {"app_id": "app", "type": "PAGE", "profile_id": "201", "user_id": "301",
                  "is_valid": True, "expires_at": expires, "data_access_expires_at": expires,
                  "scopes": ["pages_show_list", "pages_read_engagement", "pages_manage_posts"]}
    page_debug.update(metadata_change)
    diagnostic = {}

    def fetch(url, *, bearer=None):
        parsed = urlsplit(url)
        path = parsed.path.removeprefix("/v27.0/")
        query = parse_qs(parsed.query)
        if path == "oauth/access_token":
            return {"access_token": "synthetic"}
        if path == "debug_token":
            if query.get("input_token") == ["page-token"]:
                return {"data": page_debug}
            return {"data": {"app_id": "app", "is_valid": True, "user_id": "301",
                              "scopes": sorted(expected)}}
        if path == "201":
            return {"id": "201", "instagram_business_account": {"id": "124", "username": "synthetic"}}
        if path == "me/accounts":
            return {"data": []}
        pytest.fail("unexpected Graph request")

    grant_ref = {"connection_id": 71, "generation": 3, "create_content": True,
                 "messaging": True, "analyze": True, "scopes_verified": True}
    kwargs = {"connected_page": {"id": "201", "access_token": "page-token", "grant_ref": grant_ref},
              "page_task_diagnostic": diagnostic}
    if eligible:
        accepted = discover(fetch, "facebook_page", "app", "secret", "configuration",
                            "https://example.net/callback", "synthetic-code", **kwargs)
        selected = accepted["choices"]["124"]["credentials"]
        assert selected["page_id"] == "201"
        assert selected["access_token"] == "page-token"
        assert selected["facebook_grant_ref"] == {"connection_id": 71, "generation": 3}
        assert set(accepted["scopes"]) == expected
        assert diagnostic["fallback_applied"] is True
        assert diagnostic["scope_targets_allow_asset"] is True
    else:
        with pytest.raises(HTTPException) as failure:
            discover(fetch, "facebook_page", "app", "secret", "configuration",
                     "https://example.net/callback", "synthetic-code", **kwargs)
        assert failure.value.detail["code"] == "no_eligible_asset"
        assert diagnostic["fallback_applied"] is False
        assert diagnostic["page_token_metadata_verified"] is False


@pytest.mark.parametrize("row", [
    [{"id": "202", "tasks": ["CREATE_CONTENT", "ANALYZE", "MESSAGING"]}],
    [{"id": "201", "tasks": ["CREATE_CONTENT", "MESSAGING"]}],
])
def test_nonempty_role_edge_never_uses_existing_facebook_grant(row):
    expected = INSTAGRAM_SCOPES | {"pages_show_list", "pages_read_engagement"}
    diagnostic = {}

    def fetch(url, *, bearer=None):
        path = urlsplit(url).path.removeprefix("/v27.0/")
        if path == "oauth/access_token":
            return {"access_token": "synthetic"}
        if path == "debug_token":
            return {"data": {"app_id": "app", "is_valid": True, "user_id": "301",
                              "scopes": sorted(expected)}}
        if path == "201":
            return {"id": "201", "instagram_business_account": {"id": "124", "username": "synthetic"}}
        if path == "me/accounts":
            return {"data": row}
        pytest.fail("unexpected Graph request")

    with pytest.raises(HTTPException) as failure:
        discover(fetch, "facebook_page", "app", "secret", "configuration",
                 "https://example.net/callback", "synthetic-code",
                 connected_page={"id": "201", "access_token": "page-token", "grant_ref": {
                     "connection_id": 71, "generation": 3, "create_content": True,
                     "messaging": True, "analyze": True, "scopes_verified": True}},
                 page_task_diagnostic=diagnostic)
    assert failure.value.detail["code"] == "no_eligible_asset"
    assert "fallback_attempted" not in diagnostic


@pytest.mark.parametrize("env,method,diagnostic", [
    ("dev", "facebook_page", {"recognized": ["email", "pages_manage_posts"], "unknown_count": 1}),
    ("production", "facebook_page", None),
    ("local", "facebook_page", None),
    ("dev", "unified", None),
])
def test_rejected_permissions_have_bounded_dev_diagnostics(monkeypatch, env, method, diagnostic):
    from app.config import get_settings

    monkeypatch.setattr(get_settings(), "app_env", env)
    scopes = [*INSTAGRAM_SCOPES, "email", "pages_manage_posts", "synthetic-private-text"]
    if method == "facebook_page":
        scopes.extend(["pages_show_list", "pages_read_engagement"])

    def fetch(url, *, bearer=None):
        if urlsplit(url).path.endswith("/oauth/access_token"):
            return {"access_token": "synthetic"}
        assert urlsplit(url).path.endswith("/debug_token")
        return {"data": {"scopes": scopes, "app_id": "app", "is_valid": True}}

    with pytest.raises(HTTPException) as rejected:
        discover(fetch, method, "app", "secret", "configuration", "https://example.net/callback", "synthetic-code")
    expected = {"code": "permissions_unsupported", "message": "The Instagram configuration requested an unsupported permission."}
    if diagnostic is not None:
        expected["permission_diagnostic"] = diagnostic
    assert rejected.value.status_code == 400
    assert rejected.value.detail == expected
