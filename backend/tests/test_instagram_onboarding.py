from urllib.parse import urlsplit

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
