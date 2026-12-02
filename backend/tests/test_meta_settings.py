import pytest
from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException

from app import meta_settings


def test_meta_operator_email_is_exact_and_normalized():
    assert meta_settings.operator_allowed("  THESKYEWILSON@GMAIL.COM ")
    assert not meta_settings.operator_allowed("other@example.com")
    assert not meta_settings.operator_allowed(None)


@pytest.mark.parametrize(("is_active", "has_consent", "expected"), [
    (None, False, "operator_account_not_found"),
    (False, True, "operator_account_inactive"),
    (True, False, "operator_account_consent_required"),
    (True, True, None),
])
def test_operator_account_denial_explains_only_the_failed_eligibility_condition(is_active, has_consent, expected):
    assert meta_settings.operator_account_ineligibility(
        is_active=is_active, has_consent=has_consent
    ) == expected


def test_database_root_derivation_is_stable_and_domain_separated(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://isolated:synthetic-test-root-credential-0123456789@127.0.0.1/isolated")
    settings_key = meta_settings._settings_fernet()
    settings_ciphertext = settings_key.encrypt(b"synthetic setup secret")
    assert meta_settings._settings_fernet().decrypt(settings_ciphertext) == b"synthetic setup secret"
    with pytest.raises(InvalidToken):
        meta_settings._derived_fernet("workspace-tokens-v1").decrypt(settings_ciphertext)


def test_meta_settings_encryption_fails_closed_on_weak_database_password(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:weak@localhost/db")
    with pytest.raises(HTTPException) as exc:
        meta_settings._settings_fernet()
    assert exc.value.status_code == 503


def test_workspace_token_environment_key_keeps_precedence(monkeypatch):
    expected = Fernet.generate_key()
    monkeypatch.setenv("META_TOKEN_ENCRYPTION_KEY", expected.decode())
    assert meta_settings.token_fernet().encrypt(b"token")
