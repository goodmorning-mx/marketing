import os

import pytest
from cryptography.fernet import Fernet
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import main, meta_settings
from test_postgres_self_service import ORIGIN_HEADERS, PASSWORD, account_stack, client, register

pytestmark = pytest.mark.skipif(not os.getenv("TEST_DATABASE_URL"), reason="requires PostgreSQL")


def test_meta_operator_setup_is_authenticated_origin_checked_and_secret_safe(account_stack, monkeypatch):
    engine, mailbox = account_stack
    # Keep the PostgreSQL service's short CI password for DB connectivity; the
    # pure-unit test separately verifies derivation from a synthetic strong root.
    test_key = Fernet.generate_key()
    monkeypatch.setattr(meta_settings, "_settings_fernet", lambda: Fernet(test_key))
    monkeypatch.setattr(main.settings, "app_env", "dev")
    monkeypatch.delenv("META_CLIENT_ID", raising=False)
    monkeypatch.delenv("META_CLIENT_SECRET", raising=False)
    monkeypatch.delenv("META_FB_LOGIN_CONFIG_ID", raising=False)
    monkeypatch.delenv("META_IG_PAGE_LOGIN_CONFIG_ID", raising=False)
    monkeypatch.delenv("META_REDIRECT_URI", raising=False)
    monkeypatch.delenv("META_IG_REDIRECT_URI", raising=False)
    operator_email = "theskyewilson@gmail.com"
    register(mailbox, operator_email)
    register(mailbox, "ordinary-workspace-owner@example.net")
    operator = client()
    assert operator.post("/auth/session/login", headers=ORIGIN_HEADERS,
                          json={"email": operator_email, "password": PASSWORD}).status_code == 200
    ordinary = client()
    assert ordinary.post("/auth/session/login", headers=ORIGIN_HEADERS,
                          json={"email": "ordinary-workspace-owner@example.net", "password": PASSWORD}).status_code == 200
    try:
        assert client().get("/admin/meta-integration", headers=ORIGIN_HEADERS).status_code == 401
        denied = ordinary.get("/admin/meta-integration", headers=ORIGIN_HEADERS)
        assert denied.status_code == 403
        assert denied.json()["detail"] == {"code": "operator_not_designated"}
        assert operator.get("/admin/meta-integration", headers={"Origin": "https://evil.example"}).status_code == 403

        # Setup access is scoped to the existing designated active account;
        # customer Terms/Privacy consent is not an operator credential.
        with engine.begin() as db:
            db.execute(text("""DELETE FROM goodmarketing_account_consents c
                USING gm_auth_users u WHERE c.user_id=u.id AND lower(u.email)=:email"""),
                {"email": operator_email})
        monkeypatch.setattr(main.settings, "app_env", "production")
        unavailable = operator.get("/admin/meta-integration", headers=ORIGIN_HEADERS)
        assert unavailable.status_code == 404
        assert unavailable.json()["detail"] == {"code": "setup_not_available"}
        monkeypatch.setattr(main.settings, "app_env", "dev")
        before = operator.get("/admin/meta-integration", headers=ORIGIN_HEADERS)
        assert before.status_code == 200
        assert before.headers["cache-control"] == "no-store"
        assert before.json()["client_secret_present"] is False
        with engine.begin() as db:
            assert db.execute(text("""SELECT count(*) FROM goodmarketing_account_consents c
                JOIN gm_auth_users u ON u.id=c.user_id WHERE lower(u.email)=:email"""),
                {"email": operator_email}).scalar_one() == 0

        secret = "synthetic-only-meta-secret-do-not-log"
        facebook_only = operator.put("/admin/meta-integration", headers=ORIGIN_HEADERS, json={
            "client_id": "2387965598670838", "client_secret": secret,
            "fb_config_id": "1666377884860360", "ig_page_config_id": "",
            "fb_redirect_uri": meta_settings.REDIRECT_URI,
            "ig_redirect_uri": meta_settings.REDIRECT_URI,
        })
        assert facebook_only.status_code == 200, facebook_only.text
        assert secret not in facebook_only.text
        assert facebook_only.json()["facebook_ready"] is True
        assert facebook_only.json()["instagram_page_ready"] is False

        saved = operator.put("/admin/meta-integration", headers=ORIGIN_HEADERS, json={
            "client_id": "1234567890", "client_secret": secret,
            "fb_config_id": "1666377884860360", "ig_page_config_id": "9988776655",
            "fb_redirect_uri": meta_settings.REDIRECT_URI,
            "ig_redirect_uri": meta_settings.REDIRECT_URI,
        })
        assert saved.status_code == 200, saved.text
        assert secret not in saved.text
        assert saved.json()["facebook_ready"] is True
        assert saved.json()["instagram_page_ready"] is True
        with engine.begin() as db:
            row = db.execute(text("SELECT client_secret_ciphertext FROM goodmarketing_meta_integration_config WHERE id=1")).scalar_one()
        assert secret not in row

        with Session(engine) as db:
            config = meta_settings.resolve(db)
            assert config.client_id == "1234567890"
            assert config.client_secret == secret
            monkeypatch.setenv("META_CLIENT_ID", "environment-app-id")
            overridden = meta_settings.resolve(db)
            assert overridden.client_id == "environment-app-id"
            assert overridden.fb_config_id == "1666377884860360"

        with engine.begin() as db:
            db.execute(text("UPDATE gm_auth_users SET is_active=false WHERE lower(email)=:email"),
                       {"email": operator_email})
        inactive = operator.get("/admin/meta-integration", headers=ORIGIN_HEADERS)
        assert inactive.status_code == 403
        assert inactive.json()["detail"] == {"code": "operator_account_inactive"}
    finally:
        operator.close()
        ordinary.close()
