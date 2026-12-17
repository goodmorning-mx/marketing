"""Company onboarding draft models and tenant-scoped persistence helpers."""
from __future__ import annotations

import base64
import binascii
import io
import os
import re
import uuid
from typing import Annotated, Literal

import psycopg
from psycopg.rows import dict_row
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_serializer, model_validator
from PIL import Image, UnidentifiedImageError

MAX_PHOTO_BYTES = 128 * 1024
TONES = {"friendly", "professional", "playful", "other"}
PHOTO_DATA_URI = re.compile(r"^data:(image/png|image/jpeg|image/webp);base64,([A-Za-z0-9+/]*={0,2})$")


class Offering(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    kind: Literal["product", "service"] | None = None
    name: str = Field(max_length=160)
    description: str = Field(default="", max_length=2000)
    photo: str | None = None

    @model_serializer(mode="wrap")
    def preserve_legacy_response(self, serialize):
        data = serialize(self)
        if not self.description:
            data.pop("description", None)
        return data

    @field_validator("id")
    @classmethod
    def valid_uuid(cls, value: str) -> str:
        try:
            return str(uuid.UUID(value))
        except (ValueError, AttributeError) as exc:
            raise ValueError("Offering id must be a UUID.") from exc

    @field_validator("photo")
    @classmethod
    def bounded_photo(cls, value: str | None) -> str | None:
        if value is None:
            return value
        if len(value) > (MAX_PHOTO_BYTES * 4 // 3 + 128):
            raise ValueError("Offering photo is too large.")
        match = PHOTO_DATA_URI.fullmatch(value)
        if not match:
            raise ValueError("Offering photo must be a PNG, JPEG, or WebP data URI.")
        try:
            data = base64.b64decode(match.group(2), validate=True)
        except (binascii.Error, ValueError) as exc:
            raise ValueError("Offering photo is not valid base64.") from exc
        if not data or len(data) > MAX_PHOTO_BYTES:
            raise ValueError("Offering photo is too large.")
        expected = {"image/png": "PNG", "image/jpeg": "JPEG", "image/webp": "WEBP"}[match.group(1)]
        try:
            with Image.open(io.BytesIO(data)) as image:
                if image.format != expected or image.width < 1 or image.height < 1 or image.width * image.height > 16_000_000:
                    raise ValueError("Offering photo content does not match its image type or size.")
                image.verify()
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
            raise ValueError("Offering photo is not a valid image.") from exc
        return value


class OnboardingLayout(BaseModel):
    """Workspace-backed answers collected by the redesigned guide."""

    model_config = ConfigDict(extra="forbid")
    step: Literal["company", "brand", "products", "marketing", "channels", "media", "review"] = "company"
    fields: dict[
        Literal["industry", "industry-other", "market-geography", "mission", "founded-year",
                "employee-count", "audience", "audience-other", "goal", "goal-other"],
        Annotated[str, Field(max_length=2000)],
    ] = Field(default_factory=dict)
    scores: dict[
        Annotated[str, Field(pattern=r"^(personality|market)-[a-z]{1,20}$")],
        Annotated[int, Field(ge=0, le=10)],
    ] = Field(default_factory=dict, max_length=17)
    palette: dict[
        Literal["canvas", "surface", "primary", "accent", "text", "muted"],
        Annotated[str, Field(pattern=r"^#[0-9a-fA-F]{6}$")],
    ] = Field(default_factory=dict)
    fonts: dict[
        Literal["core", "display", "mono"],
        Annotated[str, Field(max_length=40, pattern=r"^[a-zA-Z0-9 ]*$")],
    ] = Field(default_factory=dict)
    website: str = Field(default="", max_length=2048)
    content_pillars: list[Annotated[str, Field(max_length=300)]] = Field(default_factory=list, max_length=12)
    production_preferences: list[Annotated[str, Field(max_length=300)]] = Field(default_factory=list, max_length=12)


class OnboardingDraft(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: Literal["guided", "chat"] | None = None
    language: Literal["en", "es"] = "en"
    step: int = Field(default=0, ge=0, le=4)
    name: str = Field(default="", max_length=160)
    description: str = ""
    business_types: list[Literal["product", "service", "other"]] = Field(default_factory=list, max_length=3)
    tone: Literal["friendly", "professional", "playful", "other"] | None = None
    formality: int | None = Field(default=None, ge=0, le=4)
    offerings: list[Offering] = Field(default_factory=list, max_length=100)
    location_modes: list[Literal["visit_us", "visit_customers", "online", "other"]] = Field(default_factory=list, max_length=4)
    address: str = Field(default="", max_length=300)
    service_area: str = Field(default="", max_length=300)
    skipped: list[Literal["company", "brand", "offerings", "locations"]] = Field(default_factory=list, max_length=4)
    not_applicable: list[Literal["brand", "offerings", "locations"]] = Field(default_factory=list, max_length=3)
    complete: bool = False
    layout: OnboardingLayout | None = None

    @model_serializer(mode="wrap")
    def preserve_legacy_response(self, serialize):
        data = serialize(self)
        if self.layout is None:
            data.pop("layout", None)
        return data

    @field_validator("business_types", "location_modes", "skipped", "not_applicable")
    @classmethod
    def unique_choices(cls, value):
        if len(value) != len(set(value)):
            raise ValueError("Choices must be unique.")
        return value

    @model_validator(mode="after")
    def consistent_draft(self):
        if set(self.skipped) & set(self.not_applicable):
            raise ValueError("A section can only have one status.")
        if len({item.id for item in self.offerings}) != len(self.offerings):
            raise ValueError("Offering IDs must be unique.")
        if self.complete and (self.step != 4 or not self.mode or not self.name.strip()):
            raise ValueError("Review the company details and enter a company name to finish.")
        return self


class OnboardingWrite(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: int = Field(ge=0)
    draft: OnboardingDraft


def require_owner(identity) -> None:
    if "owner" not in identity.roles or not {"workspace:read", "marketing:write"}.issubset(identity.permissions):
        raise HTTPException(status_code=403, detail="Company setup is available to workspace owners.")


def _load_onboarding_context(connection, organization_id: str) -> dict:
    """Return saved draft plus the existing primary brand brief for chat or UI context."""
    row = connection.execute(
        "SELECT revision, draft FROM goodmarketing_company_onboarding WHERE organization_id = %s",
        (organization_id,),
    ).fetchone()
    brand = connection.execute(
        "SELECT name, summary, audience, tone, goal FROM brands WHERE tenant_id = %s AND is_primary = true",
        (organization_id,),
    ).fetchone()
    tone = brand["tone"] if brand else None
    initial = OnboardingDraft(
        name=brand["name"] if brand else "",
        description=(brand["summary"] or "") if brand else "",
        tone=tone if tone in TONES else None,
    )
    return {
        "revision": int(row["revision"]) if row else 0,
        "draft": row["draft"] if row else initial.model_dump(mode="json"),
        "primary_brand": ({
            "brand_name": brand["name"], "description": brand["summary"],
            "audience": brand["audience"], "voice_tone": brand["tone"],
            "primary_goal": brand["goal"],
        } if brand else None),
    }


def _save_onboarding(connection, organization_id: str, expected_revision: int, draft: OnboardingDraft) -> dict:
    """Insert/update a draft with per-organization revision compare-and-swap."""
    current = connection.execute(
        "SELECT revision, draft FROM goodmarketing_company_onboarding WHERE organization_id = %s FOR UPDATE",
        (organization_id,),
    ).fetchone()
    actual = int(current["revision"]) if current else 0
    if actual != expected_revision:
        raise HTTPException(status_code=412, detail="The onboarding draft changed. Reload before saving.")
    revision = actual + 1
    payload = draft.model_dump(mode="json")
    if current:
        saved = connection.execute(
            "UPDATE goodmarketing_company_onboarding SET draft = %s, revision = %s, updated_at = now() WHERE organization_id = %s AND revision = %s RETURNING revision, draft",
            (psycopg.types.json.Jsonb(payload), revision, organization_id, actual),
        ).fetchone()
    else:
        saved = connection.execute(
            "INSERT INTO goodmarketing_company_onboarding (organization_id, revision, draft) VALUES (%s, %s, %s) ON CONFLICT (organization_id) DO NOTHING RETURNING revision, draft",
            (organization_id, revision, psycopg.types.json.Jsonb(payload)),
        ).fetchone()
    if not saved:
        raise HTTPException(status_code=412, detail="The onboarding draft changed. Reload before saving.")
    if draft.complete and (not current or not current["draft"]["complete"]):
        _sync_primary_brand(connection, organization_id, draft)
    return {"revision": int(saved["revision"]), "draft": saved["draft"]}


def _sync_primary_brand(connection, organization_id: str, draft: OnboardingDraft) -> None:
    """Update the existing primary identity only; preserve all unrelated brief fields."""
    row = connection.execute(
        "SELECT id, revision, tone FROM brands WHERE tenant_id = %s AND is_primary = true FOR UPDATE",
        (organization_id,),
    ).fetchone()
    name = draft.name.strip()
    current_tone = row["tone"] if row else None
    legacy_tone = current_tone if current_tone and current_tone not in TONES else ""
    tone = draft.tone or legacy_tone
    description = draft.description
    if row:
        updated = connection.execute(
            "UPDATE brands SET name = %s, summary = %s, tone = %s, revision = revision + 1 WHERE tenant_id = %s AND id = %s AND is_primary = true AND revision = %s RETURNING id",
            (name, description, tone, organization_id, row["id"], row["revision"]),
        ).fetchone()
        if not updated:
            raise HTTPException(status_code=412, detail="The primary brand changed. Reload before completing onboarding.")
    else:
        created = connection.execute(
            "INSERT INTO brands (tenant_id, name, website, industry, summary, audience, tone, goal, positioning, offers, message, metrics, target_date, growth_timeline, platforms, is_primary, revision) VALUES (%s, %s, '', '', %s, '', %s, '', '', '', '', '', '', '', '[]', true, 1) ON CONFLICT DO NOTHING RETURNING id",
            (organization_id, name, description, tone),
        ).fetchone()
        if not created:
            raise HTTPException(status_code=412, detail="The primary brand changed. Reload before completing onboarding.")
    connection.execute("UPDATE gm_auth_organizations SET name = %s WHERE id = %s", (name, organization_id))


def _connection():
    url = os.getenv("DATABASE_URL", "")
    if not url:
        raise HTTPException(status_code=503, detail="Account storage is not configured.")
    url = url.replace("postgresql+psycopg://", "postgresql://", 1)
    try:
        return psycopg.connect(url, row_factory=dict_row, connect_timeout=5)
    except psycopg.Error as exc:
        raise HTTPException(status_code=503, detail="Account storage is temporarily unavailable.") from exc


def read_draft(organization_id: str, connection=None) -> dict:
    """Load draft and current primary brief; tone preserves legacy freeform values."""
    if connection is not None:
        return _load_onboarding_context(connection, organization_id)
    with _connection() as owned_connection:
        return _load_onboarding_context(owned_connection, organization_id)


def save_draft(organization_id: str, revision: int, draft: OnboardingDraft, connection=None) -> dict:
    """Persist a tenant draft using revision CAS, syncing identity on completion."""
    if connection is not None:
        return _save_onboarding(connection, organization_id, revision, draft)
    with _connection() as owned_connection:
        return _save_onboarding(owned_connection, organization_id, revision, draft)
