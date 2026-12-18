"""Workspace delivery queue. Legacy adapter jobs have no workspace_id."""

import hashlib
import json
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import HTTPException
from pydantic import AwareDatetime, BaseModel, Field, field_validator
from sqlalchemy import and_, or_, select, text
from sqlalchemy.orm import Session

from app.models import Brand, Campaign, ContentItem, ContentMedia

FORMATS = {"facebook": {"text", "link", "photo"}, "instagram": {"photo", "reel"}}
PUBLIC_FIELDS = (
    "id", "content_id", "content_revision", "platform", "status", "scheduled_at",
    "display_timezone", "remote_post_id", "published_at", "permalink", "error_code",
)


class ScheduleDelivery(BaseModel):
    platforms: list[Literal["facebook", "instagram"]] = Field(min_length=1, max_length=2)
    scheduled_at: AwareDatetime | None = None
    display_timezone: str = Field(min_length=1, max_length=80)

    @field_validator("display_timezone")
    @classmethod
    def validate_timezone(cls, value):
        try:
            ZoneInfo(value)
        except (ValueError, ZoneInfoNotFoundError) as exc:
            raise ValueError("Choose a valid IANA time zone.") from exc
        return value


def public_job(row):
    return {**{key: row[key] for key in PUBLIC_FIELDS},
            "content_title": row.get("content_title"),
            "cancellable": row["status"] in {"scheduled", "publishing"} and row["phase"] in {"start", "poll", "submit"}}


def active_owner(db: Session, workspace: str, user: str, *, lock=False) -> bool:
    query = """
        SELECT 1 FROM gm_auth_memberships m JOIN gm_auth_users u ON u.id = m.user_id
        WHERE m.organization_id = :workspace AND m.user_id = :user AND u.is_active
          AND jsonb_exists(m.roles::jsonb, 'owner')
          AND jsonb_exists(m.permissions::jsonb, 'marketing:write')
    """
    if lock:
        query += " FOR SHARE OF m, u"
    return db.scalar(text(query), {"workspace": workspace, "user": user}) is not None


def locked_content(db, workspace, content_id):
    ownership = or_(Campaign.workspace_id == workspace,
                    and_(Campaign.workspace_id.is_(None), Brand.tenant_id == workspace))
    return db.execute(select(ContentItem, Campaign).join(Campaign).outerjoin(Brand).where(
        ContentItem.id == content_id, ContentItem.kind.is_not(None),
        ContentItem.deleted_at.is_(None), ownership,
    ).with_for_update(of=(ContentItem, Campaign))).first()


def schedule(db, workspace, owner, content_id, validator, request_key, payload: ScheduleDelivery):
    from app.main import _require_content_etag_value

    try:
        request_id = str(UUID(request_key or ""))
    except ValueError as exc:
        raise HTTPException(428, "A UUID Idempotency-Key is required.") from exc
    platforms = sorted(set(payload.platforms))
    now = datetime.now(timezone.utc)
    due = payload.scheduled_at.astimezone(timezone.utc) if payload.scheduled_at else None
    fingerprint = hashlib.sha256(json.dumps([
        content_id, platforms, due.isoformat() if due else None, payload.display_timezone, validator,
    ], separators=(",", ":")).encode()).hexdigest()
    # Serialize retries for a request key, even if a caller changes the content ID.
    db.execute(text("SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))"),
               {"key": f"publish:{workspace}:{request_id}"})
    if not active_owner(db, workspace, owner):
        raise HTTPException(403, "An active workspace owner is required.")
    existing = db.execute(text("""
        SELECT * FROM publish_jobs WHERE workspace_id = :workspace AND request_id = :request
        ORDER BY id
    """), {"workspace": workspace, "request": request_id}).mappings().all()
    if existing:
        if existing[0]["request_fingerprint"].strip() != fingerprint:
            raise HTTPException(409, "This scheduling request has already been used.")
        return [public_job(row) for row in existing]
    if due and due <= now:
        raise HTTPException(422, "Select a future delivery time.")
    row = locked_content(db, workspace, content_id)
    if row is None:
        raise HTTPException(404, "Content not found.")
    content, campaign = row
    _require_content_etag_value(validator, workspace, content)
    if campaign.archived_at is not None or content.status != "approved" or not content.approved_at or not content.approved_by_user_id:
        raise HTTPException(409, "Approve an active campaign item before scheduling.")
    if any(platform not in content.platforms or content.kind not in FORMATS[platform] for platform in platforms):
        raise HTTPException(422, "A selected destination does not support this approved item.")
    media = db.execute(select(ContentMedia.id, ContentMedia.sha256, ContentMedia.media_type).where(
        ContentMedia.content_id == content.id, ContentMedia.workspace_id == workspace,
    )).first()
    if content.kind in {"photo", "reel"} and (
        not media or media.media_type != {"photo": "image/jpeg", "reel": "video/mp4"}[content.kind]
    ):
        raise HTTPException(409, "The approved upload is unavailable.")
    created = []
    for platform in platforms:
        connection = db.execute(text("""
            SELECT * FROM platform_connections
            WHERE workspace_id = :workspace AND platform = :platform FOR SHARE
        """), {"workspace": workspace, "platform": platform}).mappings().first()
        if not connection or connection["status"] != "connected" or not connection["token_ciphertext"]:
            raise HTTPException(409, f"Connect an eligible {platform} destination first.")
        delivery = db.execute(text("""
            INSERT INTO publish_jobs (
                workspace_id, content_id, platform, status, connection_id, connection_generation,
                destination_id, content_revision, approved_by_user_id, approved_at, requested_by_user_id,
                scheduled_at, display_timezone, request_id, request_fingerprint, next_action_at, phase,
                media_id, media_sha256, remote_post_id, error_code, error_message
            ) VALUES (
                :workspace, :content, :platform, 'scheduled', :connection, :generation,
                :destination, :revision, :approver, :approved_at, :owner,
                :due, :zone, :request, :fingerprint, :due, 'start',
                :media, :sha, '', '', ''
            ) ON CONFLICT DO NOTHING RETURNING *
        """), {
            "workspace": workspace, "content": content.id, "platform": platform,
            "connection": connection["id"], "generation": connection["generation"],
            "destination": connection["remote_account_id"], "revision": content.revision,
            "approver": content.approved_by_user_id, "approved_at": content.approved_at, "owner": owner,
            "due": due or now, "zone": payload.display_timezone, "request": request_id,
            "fingerprint": fingerprint, "media": media.id if media else None, "sha": media.sha256 if media else None,
        }).mappings().first()
        if delivery is None:
            raise HTTPException(409, "A delivery already exists for this revision and destination.")
        created.append(public_job(delivery))
    db.commit()
    return created


def list_jobs(db, workspace, campaign_id=None):
    rows = db.execute(text("""
        SELECT j.*, i.title AS content_title FROM publish_jobs j JOIN content_items i ON i.id = j.content_id
        WHERE j.workspace_id = :workspace
          AND (CAST(:campaign AS INTEGER) IS NULL OR i.campaign_id = :campaign)
        ORDER BY j.scheduled_at DESC, j.id DESC
    """), {"workspace": workspace, "campaign": campaign_id}).mappings()
    return [public_job(row) for row in rows]


def cancel(db, workspace, owner, job_id):
    if not active_owner(db, workspace, owner):
        raise HTTPException(403, "An active workspace owner is required.")
    row = db.execute(text("""
        SELECT * FROM publish_jobs WHERE workspace_id = :workspace AND id = :id FOR UPDATE
    """), {"workspace": workspace, "id": job_id}).mappings().first()
    if row is None:
        raise HTTPException(404, "Delivery not found.")
    if row["status"] == "cancelled":
        return public_job(row)
    if row["status"] not in {"scheduled", "publishing"} or row["phase"] not in {"start", "poll", "submit"}:
        raise HTTPException(409, "This delivery has already started publishing or needs confirmation.")
    result = db.execute(text("""
        UPDATE publish_jobs SET status = 'cancelled', error_code = 'cancelled_by_owner',
          claim_id = NULL, lease_until = NULL, next_action_at = NULL, media_grant_digest = NULL,
          media_grant_expires_at = NULL WHERE id = :id RETURNING *
    """), {"id": job_id}).mappings().one()
    db.commit()
    return public_job(result)
