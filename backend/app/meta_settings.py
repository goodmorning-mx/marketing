"""Shared DEV Meta app configuration with a deployment-persistent key root.

The root of trust is the high-entropy PostgreSQL password delivered in the
Factory-managed DATABASE_URL. Domain-separated Fernet keys are derived at
runtime; neither the password nor the derived keys are stored in PostgreSQL.
Changing that database credential requires re-entering shared Meta settings.
"""

import base64
import hashlib
import os
import re
from dataclasses import dataclass

from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

REDIRECT_URI = "https://dev.marketing.goodmorning.mx/workspace/channels/oauth/"
# Hash of the designated DEV operator email supplied by the account owner.
DEV_OPERATOR_EMAIL_SHA256 = "e7903c573e3e3fd5f32ca0189f4bab0f44b14f73ac5a744ce69a27ab583df2c8"
_ID = re.compile(r"^[0-9]{1,64}$")


@dataclass(frozen=True)
class MetaConfig:
    client_id: str
    client_secret: str
    fb_config_id: str
    ig_page_config_id: str
    fb_redirect_uri: str
    ig_redirect_uri: str
    source: str


def _derived_fernet(domain: str) -> Fernet:
    database_url = os.getenv("DATABASE_URL", "")
    try:
        password = make_url(database_url).password
    except Exception:
        password = None
    # Factory provisions PostgreSQL credentials from a cryptographically random
    # 36-byte token. Reject weak/missing local values instead of guessing.
    if not isinstance(password, str) or len(password) < 32:
        raise HTTPException(503, {"code": "setup_unavailable", "message": "Secure Meta storage is unavailable."})
    key = HKDF(
        algorithm=hashes.SHA256(),
        length=32,
        salt=b"GoodMarketing-Meta-DEV-v1",
        info=("goodmarketing/meta/" + domain).encode(),
    ).derive(password.encode())
    return Fernet(base64.urlsafe_b64encode(key))


def token_fernet() -> Fernet:
    """Keep existing env key behavior; derive a stable fallback for DEV."""
    configured = os.getenv("META_TOKEN_ENCRYPTION_KEY", "")
    if configured:
        try:
            return Fernet(configured.encode())
        except (ValueError, TypeError):
            raise HTTPException(503, {"code": "setup_unavailable", "message": "Meta credential encryption is unavailable."}) from None
    return _derived_fernet("workspace-tokens-v1")


def _settings_fernet() -> Fernet:
    return _derived_fernet("shared-settings-v1")


def operator_allowed(email: str | None) -> bool:
    if not isinstance(email, str) or not email.strip():
        return False
    digest = hashlib.sha256(email.strip().lower().encode()).hexdigest()
    return digest == DEV_OPERATOR_EMAIL_SHA256


def operator_account_ineligibility(*, is_active: bool | None, has_consent: bool) -> str | None:
    """Return a narrowly scoped, non-secret reason for a designated account denial."""
    if is_active is None:
        return "operator_account_not_found"
    if not is_active:
        return "operator_account_inactive"
    if not has_consent:
        return "operator_account_consent_required"
    return None


def _saved(db: Session):
    try:
        return db.execute(text("""SELECT client_id, client_secret_ciphertext, fb_config_id,
            ig_page_config_id, fb_redirect_uri, ig_redirect_uri
            FROM goodmarketing_meta_integration_config WHERE id=1""")).mappings().first()
    except Exception:
        raise HTTPException(503, {"code": "setup_unavailable", "message": "Meta setup storage is unavailable."}) from None


def _decrypt_secret(ciphertext: str) -> str:
    try:
        return _settings_fernet().decrypt(ciphertext.encode()).decode()
    except (InvalidToken, ValueError, TypeError, UnicodeDecodeError):
        raise HTTPException(503, {"code": "setup_unavailable", "message": "Saved Meta setup must be entered again."}) from None


def _env_or_saved(env_name: str, saved_value: str) -> tuple[str, str]:
    environment_value = os.getenv(env_name, "")
    if environment_value:
        return environment_value, "environment"
    return saved_value, "database"


def resolve(db: Session) -> MetaConfig:
    row = _saved(db)
    stored = row or {}
    stored_secret = (_decrypt_secret(stored["client_secret_ciphertext"])
                     if row and not os.getenv("META_CLIENT_SECRET", "") else "")
    # Environment settings override the stored value field-by-field for
    # existing deployments. Empty environment values fall back to DEV storage.
    client_id, id_source = _env_or_saved("META_CLIENT_ID", stored.get("client_id", ""))
    client_secret, secret_source = _env_or_saved("META_CLIENT_SECRET", stored_secret)
    fb_id, fb_source = _env_or_saved("META_FB_LOGIN_CONFIG_ID", stored.get("fb_config_id", ""))
    ig_id, ig_source = _env_or_saved("META_IG_PAGE_LOGIN_CONFIG_ID", stored.get("ig_page_config_id", ""))
    fb_redirect, fb_redirect_source = _env_or_saved("META_REDIRECT_URI", stored.get("fb_redirect_uri", ""))
    ig_redirect, ig_redirect_source = _env_or_saved("META_IG_REDIRECT_URI", stored.get("ig_redirect_uri", ""))
    source = "environment" if "environment" in {
        id_source, secret_source, fb_source, ig_source, fb_redirect_source, ig_redirect_source
    } else "database"
    return MetaConfig(client_id, client_secret, fb_id, ig_id, fb_redirect, ig_redirect, source)


def save(db: Session, *, client_id: str, client_secret: str, fb_config_id: str,
         ig_page_config_id: str, fb_redirect_uri: str, ig_redirect_uri: str) -> dict:
    values = (client_id.strip(), client_secret, fb_config_id.strip(), ig_page_config_id.strip(),
              fb_redirect_uri.strip(), ig_redirect_uri.strip())
    if (not _ID.fullmatch(values[0]) or not _ID.fullmatch(values[2]) or not _ID.fullmatch(values[3])
            or not values[1] or len(values[1]) > 512
            or values[4] != REDIRECT_URI or values[5] != REDIRECT_URI):
        raise HTTPException(422, {"code": "invalid_setup", "message": "Check the Meta app IDs and exact DEV redirect."})
    ciphertext = _settings_fernet().encrypt(values[1].encode()).decode()
    db.execute(text("""INSERT INTO goodmarketing_meta_integration_config
        (id, client_id, client_secret_ciphertext, fb_config_id, ig_page_config_id,
         fb_redirect_uri, ig_redirect_uri, updated_at)
        VALUES (1, :client_id, :secret, :fb, :ig, :fb_redirect, :ig_redirect, now())
        ON CONFLICT (id) DO UPDATE SET client_id=EXCLUDED.client_id,
          client_secret_ciphertext=EXCLUDED.client_secret_ciphertext,
          fb_config_id=EXCLUDED.fb_config_id, ig_page_config_id=EXCLUDED.ig_page_config_id,
          fb_redirect_uri=EXCLUDED.fb_redirect_uri, ig_redirect_uri=EXCLUDED.ig_redirect_uri,
          updated_at=now()"""), {
        "client_id": values[0], "secret": ciphertext, "fb": values[2], "ig": values[3],
        "fb_redirect": values[4], "ig_redirect": values[5],
    })
    return {"saved": True}


def status(db: Session) -> dict:
    try:
        config = resolve(db)
    except HTTPException:
        config = MetaConfig("", "", "", "", "", "", "missing")
    has_app = bool(config.client_id and config.client_secret)
    fb = has_app and bool(config.fb_config_id) and config.fb_redirect_uri == REDIRECT_URI
    ig = has_app and bool(config.ig_page_config_id) and config.ig_redirect_uri == REDIRECT_URI
    return {
        "client_id_present": bool(config.client_id),
        "client_secret_present": bool(config.client_secret),
        "facebook_config_present": bool(config.fb_config_id),
        "instagram_config_present": bool(config.ig_page_config_id),
        "facebook_redirect_valid": config.fb_redirect_uri == REDIRECT_URI,
        "instagram_redirect_valid": config.ig_redirect_uri == REDIRECT_URI,
        "facebook_ready": fb,
        "instagram_page_ready": ig,
    }
