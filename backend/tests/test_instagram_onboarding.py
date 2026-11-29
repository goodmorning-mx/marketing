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
