from datetime import datetime, timedelta, timezone

from cryptography.fernet import Fernet

from app import meta_connections as meta


def setup_function():
    import os
    os.environ["META_TOKEN_ENCRYPTION_KEY"] = Fernet.generate_key().decode()


def test_encrypted_tokens_open_only_for_connected_unexpired_connection():
    now = datetime.now(timezone.utc)
    ciphertext = meta._seal({"access_token": "private-token"})
    assert "private-token" not in ciphertext
    row = {"status": "connected", "token_ciphertext": ciphertext, "token_expires_at": now + timedelta(minutes=1)}
    assert meta.open_publish_token(row, now) == "private-token"
    assert meta.open_publish_token({**row, "status": "disconnected"}, now) is None
    assert meta.open_publish_token({**row, "token_expires_at": now - timedelta(seconds=1)}, now) is None


def test_instagram_refresh_is_due_before_expiry_and_preserves_encrypted_storage(monkeypatch):
    now = datetime.now(timezone.utc)
    row = {"platform": "instagram", "status": "connected", "token_ciphertext": meta._seal({"access_token": "old"}),
           "token_expires_at": now + timedelta(days=5)}
    monkeypatch.setattr(meta, "_provider_json", lambda *_: {"access_token": "new", "expires_in": 5184000})
    token, encrypted, expiry = meta.refresh_publish_token(row, now)
    assert token == "new"
    assert "new" not in encrypted
    assert meta._open(encrypted)["access_token"] == "new"
    assert expiry > now + timedelta(days=50)


def test_instagram_refresh_is_not_attempted_for_other_platform_or_far_expiry():
    now = datetime.now(timezone.utc)
    base = {"status": "connected", "token_ciphertext": meta._seal({"access_token": "old"}),
            "token_expires_at": now + timedelta(days=30)}
    assert meta.refresh_publish_token({**base, "platform": "facebook"}, now) is None
    assert meta.refresh_publish_token({**base, "platform": "instagram"}, now) is None
