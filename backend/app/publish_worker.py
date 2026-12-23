"""Durable Graph delivery worker. Run separately with python -m app.publish_worker."""

import argparse
import hashlib
import os
import secrets
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit
from uuid import uuid4

from cryptography.fernet import Fernet
from fastapi import HTTPException
from sqlalchemy import select, text

from app.database import SessionLocal
from app.meta_delivery import DeliveryError, MetaDelivery
from app.models import ContentMedia
from app.publish_jobs import FORMATS, active_owner, locked_content

MUTATIONS = {"start": "sending", "submit": "submitting"}
MAX_RETRIES = 3
MAX_POLLS = 5
LEASE = timedelta(seconds=90)
MEDIA_TTL = timedelta(minutes=15)


def publishing_enabled():
    return os.environ.get("MARKETING_META_PUBLISH_ENABLED") == "true"


def media_origin():
    value = os.environ.get("MARKETING_META_MEDIA_ORIGIN", "").rstrip("/")
    try:
        parsed = urlsplit(value)
        if (parsed.scheme == "https" and parsed.hostname and not parsed.username and not parsed.password
                and not parsed.path and not parsed.query and not parsed.fragment and parsed.port in {443, None}):
            return value
    except ValueError:
        pass
    return None


def publishing_configured():
    if not publishing_enabled() or not media_origin():
        return False
    try:
        Fernet(os.environ.get("META_TOKEN_ENCRYPTION_KEY", "").encode())
    except (TypeError, ValueError):
        return False
    return True


def update_job(db, job_id, **fields):
    # Column names are fixed by internal keyword arguments; values are bound.
    assignments = ", ".join(f"{key} = :{key}" for key in fields)
    db.execute(text(f"UPDATE publish_jobs SET {assignments} WHERE id = :id"), {"id": job_id, **fields})


def finish(db, job, status, error="", **fields):
    update_job(db, job["id"], status=status, phase="complete", next_action_at=None,
               lease_until=None, claim_id=None, media_grant_digest=None,
               media_grant_expires_at=None, error_code=error, **fields)


def later(db, job, phase, when, *, status="publishing", error="", **fields):
    update_job(db, job["id"], phase=phase, next_action_at=when, status=status,
               error_code=error, lease_until=None, claim_id=None, **fields)


def claim_next(db, now):
    row = db.execute(text("""
        SELECT j.id FROM publish_jobs j WHERE j.workspace_id IS NOT NULL
          AND j.status IN ('scheduled', 'publishing', 'awaiting_confirmation')
          AND j.next_action_at IS NOT NULL AND (j.lease_until IS NULL OR j.lease_until <= :now)
          AND (j.next_action_at <= :now OR (
            j.phase IN ('start', 'poll', 'submit') AND (
              NOT EXISTS (
                SELECT 1 FROM platform_connections pc WHERE pc.id = j.connection_id
                  AND pc.generation = j.connection_generation AND pc.status = 'connected'
              ) OR NOT EXISTS (
                SELECT 1 FROM content_items i JOIN campaigns c ON c.id = i.campaign_id
                WHERE i.id = j.content_id AND i.revision = j.content_revision AND i.status = 'approved'
                  AND i.deleted_at IS NULL AND c.archived_at IS NULL
              )
            )
          ))
        ORDER BY j.next_action_at, j.id LIMIT 1 FOR UPDATE OF j SKIP LOCKED
    """), {"now": now}).scalar_one_or_none()
    if row is None:
        return None
    claim = str(uuid4())
    update_job(db, row, claim_id=claim, lease_until=now + LEASE)
    return row, claim


def locked_claim(db, claim):
    job_id, claim_id = claim
    return db.execute(text("""
        SELECT * FROM publish_jobs WHERE id = :id AND claim_id = :claim FOR UPDATE
    """), {"id": job_id, "claim": claim_id}).mappings().first()


def connection_for(db, job):
    return db.execute(text("""
        SELECT * FROM platform_connections WHERE id = :id AND workspace_id = :workspace
          AND platform = :platform AND generation = :generation AND remote_account_id = :destination
          AND status = 'connected' FOR UPDATE
    """), {"id": job["connection_id"], "workspace": job["workspace_id"], "platform": job["platform"],
           "generation": job["connection_generation"], "destination": job["destination_id"]}).mappings().first()


def dispatch_content(db, job):
    row = locked_content(db, job["workspace_id"], job["content_id"])
    if row is None:
        return None, "content_unavailable"
    item, campaign = row
    if (item.deleted_at is not None or item.kind not in FORMATS[job["platform"]]
            or job["platform"] not in item.platforms or campaign.archived_at is not None
            or item.revision != job["content_revision"] or item.status != "approved"
            or item.approved_at != job["approved_at"] or item.approved_by_user_id != job["approved_by_user_id"]):
        return None, "approval_revoked"
    for user in sorted({job["requested_by_user_id"], job["approved_by_user_id"]}):
        if not active_owner(db, job["workspace_id"], user, lock=True):
            return None, "owner_revoked"
    if job["media_id"] is not None and not db.scalar(select(ContentMedia.id).where(
        ContentMedia.id == job["media_id"], ContentMedia.content_id == item.id,
        ContentMedia.workspace_id == job["workspace_id"], ContentMedia.sha256 == job["media_sha256"],
    )):
        return None, "media_unavailable"
    return item, ""


def persist_refresh(db, connection, refresh):
    token, ciphertext, expiry = refresh
    db.execute(text("""
        UPDATE platform_connections SET token_ciphertext = :token, token_expires_at = :expiry,
          updated_at = clock_timestamp()
        WHERE id = :id AND generation = :generation
    """), {"token": ciphertext, "expiry": expiry, "id": connection["id"],
           "generation": connection["generation"]})
    return token


def default_token(db, connection, now):
    from app.meta_connections import TokenRefreshError, open_publish_token, refresh_publish_token

    try:
        token = open_publish_token(connection, now)
    except HTTPException:
        raise DeliveryError("configuration_unavailable") from None
    if not token:
        return None
    try:
        refresh = refresh_publish_token(connection, now)
    except TokenRefreshError:
        # An unexpired token can still be used when refresh is temporarily unavailable.
        # Graph authorization errors are handled by the normal dispatch path.
        return token
    return persist_refresh(db, connection, refresh) if refresh else token



class Worker:
    def __init__(self, origin, *, sessions=SessionLocal, provider=None, token_loader=default_token, clock=None):
        self.origin = origin
        self.sessions = sessions
        self.provider = provider or MetaDelivery()
        self.token_loader = token_loader
        self.clock = clock or (lambda: datetime.now(timezone.utc))

    def run_one(self):
        with self.sessions.begin() as db:
            claim = claim_next(db, self.clock())
        if claim is None:
            return self.refresh_idle()
        with self.sessions.begin() as db:
            job = locked_claim(db, claim)
            if job is None:
                return True
            phase = job["phase"]
            now = self.clock()
            if phase in MUTATIONS.values():
                self.recover_interrupted(db, job, now)
                return True
            token = None
            if phase in MUTATIONS:
                fields = {"phase": MUTATIONS[phase], "status": "publishing", "lease_until": now + LEASE}
                if phase == "start" and job["media_id"] is not None:
                    token = secrets.token_urlsafe(32)
                    fields.update(media_grant_digest=hashlib.sha256(token.encode()).hexdigest(),
                                  media_grant_expires_at=now + MEDIA_TTL)
                # Persist the intent before every provider write, including before the HTTP request.
                update_job(db, job["id"], **fields)
        with self.sessions.begin() as db:
            job = locked_claim(db, claim)
            if job is not None:
                self.execute(db, job, phase, token)
        return True

    def refresh_idle(self):
        from app.meta_connections import TokenRefreshError, refresh_publish_token

        now = self.clock()
        with self.sessions.begin() as db:
            row = db.execute(text("""
                SELECT * FROM platform_connections WHERE workspace_id IS NOT NULL
                  AND platform = 'instagram' AND status = 'connected' AND onboarding_method = 'legacy'
                  AND token_expires_at > :now AND token_expires_at <= :until
                  AND updated_at <= :last_checked
                ORDER BY token_expires_at LIMIT 1 FOR UPDATE SKIP LOCKED
            """), {"now": now, "until": now + timedelta(days=10),
                   "last_checked": now - timedelta(hours=1)}).mappings().first()
            if row is None:
                return False
            try:
                refresh = refresh_publish_token(row, now)
            except TokenRefreshError:
                refresh = None
            if refresh:
                persist_refresh(db, row, refresh)
            else:
                db.execute(text("UPDATE platform_connections SET updated_at = :now WHERE id = :id"),
                           {"now": now, "id": row["id"]})
            return True

    @staticmethod
    def recover_interrupted(db, job, now):
        if job["phase"] == "submitting" and job["container_id"]:
            later(db, job, "reconcile", now + timedelta(minutes=1), status="awaiting_confirmation",
                  error="dispatch_interrupted", polls=0)
            return
        # Facebook has no canonical ID after an interrupted write. An untracked IG
        # container cannot be published by this worker, but may have used quota.
        if job["platform"] == "instagram":
            finish(db, job, "failed", "container_creation_interrupted")
        else:
            finish(db, job, "awaiting_confirmation", "dispatch_interrupted")

    def execute(self, db, job, phase, media_token):
        now = self.clock()
        reconciliation = phase in {"confirm", "reconcile"}
        item = None
        if not reconciliation:
            item, reason = dispatch_content(db, job)
            if reason:
                finish(db, job, "cancelled", reason)
                return
        connection = connection_for(db, job)
        if connection is None:
            finish(db, job, "awaiting_confirmation" if reconciliation else "cancelled", "destination_disconnected")
            return
        job = {**job, "onboarding_method": connection["onboarding_method"]}
        try:
            token = self.token_loader(db, connection, now)
            if not token:
                raise DeliveryError("reconnect_required")
            if phase == "start":
                self.start(db, job, now, item, token, media_token)
            elif phase == "poll":
                self.check_container(db, job, now, token)
            elif phase == "submit":
                self.submit(db, job, now, token)
            elif phase == "confirm":
                published_at, permalink = self.provider.confirm(job, token)
                finish(db, job, "published", published_at=published_at, permalink=permalink)
            else:
                self.reconcile(db, job, now, token)
        except DeliveryError as exc:
            if exc.reason == "reconnect_required":
                db.execute(text("""
                    UPDATE platform_connections SET status = 'reconnect_required', generation = generation + 1
                    WHERE id = :id AND generation = :generation
                """), {"id": connection["id"], "generation": connection["generation"]})
            self.handle_error(db, job, phase, now, exc.reason)

    def start(self, db, job, now, item, token, media_token):
        media_url = f"{self.origin}/publish-media/{media_token}" if media_token else None
        if job["platform"] == "facebook":
            remote_id = self.provider.send_facebook(job, item, token, media_url)
            later(db, job, "confirm", now, status="awaiting_confirmation", remote_post_id=remote_id, polls=0)
        else:
            self.check_quota(job, token)
            container = self.provider.create_container(job, item, token, media_url)
            later(db, job, "poll", now + timedelta(minutes=1), container_id=container,
                  container_created_at=now, polls=0)

    def check_container(self, db, job, now, token):
        status = self.provider.container_status(job, token)
        if status == "FINISHED":
            later(db, job, "submit", now, polls=0)
        elif status == "IN_PROGRESS" and job["polls"] + 1 < MAX_POLLS:
            later(db, job, "poll", now + timedelta(minutes=1), polls=job["polls"] + 1)
        elif status == "PUBLISHED":
            finish(db, job, "awaiting_confirmation", "published_id_unavailable")
        else:
            finish(db, job, "failed", "container_" + status.lower())

    def check_quota(self, job, token):
        try:
            available = self.provider.quota_available(job, token)
        except DeliveryError as exc:
            if exc.reason in {"ambiguous", "throttled"}:
                raise DeliveryError("quota_preflight_retry") from None
            raise
        if not available:
            raise DeliveryError("quota_preflight_retry")

    def submit(self, db, job, now, token):
        if not job["container_created_at"] or job["container_created_at"] + timedelta(hours=24) <= now:
            finish(db, job, "failed", "container_expired")
            return
        self.check_quota(job, token)
        remote_id = self.provider.send_instagram(job, token)
        later(db, job, "confirm", now, status="awaiting_confirmation", remote_post_id=remote_id, polls=0)

    def reconcile(self, db, job, now, token):
        status = self.provider.container_status(job, token)
        if status == "PUBLISHED":
            # Meta confirms publication, but the container status has no published media ID.
            finish(db, job, "awaiting_confirmation", "published_id_unavailable")
        elif status in {"EXPIRED", "ERROR"}:
            finish(db, job, "failed", "container_" + status.lower())
        elif job["polls"] + 1 < MAX_POLLS:
            later(db, job, "reconcile", now + timedelta(minutes=1), status="awaiting_confirmation",
                  error="ambiguous_publish", polls=job["polls"] + 1)
        else:
            finish(db, job, "awaiting_confirmation", "ambiguous_publish")

    @staticmethod
    def handle_error(db, job, phase, now, reason):
        if phase in {"confirm", "reconcile"}:
            if reason != "reconnect_required" and job["polls"] + 1 < MAX_POLLS:
                later(db, job, phase, now + timedelta(minutes=1), status="awaiting_confirmation",
                      error=reason, polls=job["polls"] + 1)
            else:
                finish(db, job, "awaiting_confirmation", reason)
            return
        if reason == "throttled" and (phase == "submit" or (phase == "start" and job["platform"] == "facebook")):
            # A throttle response to the publication POST cannot establish that
            # Meta never applied the mutation. Treat it like a lost response.
            reason = "ambiguous"
        if reason in {"throttled", "quota_preflight_retry"} and job["attempts"] < MAX_RETRIES:
            later(db, job, phase, now + timedelta(minutes=2 ** (job["attempts"] + 1)),
                  status="scheduled", error=reason, attempts=job["attempts"] + 1)
        elif phase == "poll" and reason == "ambiguous" and job["polls"] + 1 < MAX_POLLS:
            later(db, job, phase, now + timedelta(minutes=1), error=reason, polls=job["polls"] + 1)
        elif reason == "ambiguous" and phase == "submit":
            later(db, job, "reconcile", now + timedelta(minutes=1), status="awaiting_confirmation",
                  error="ambiguous_publish", polls=0)
        elif reason == "ambiguous" and phase == "start" and job["platform"] == "facebook":
            finish(db, job, "awaiting_confirmation", "ambiguous_publish")
        else:
            finish(db, job, "failed", reason)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--once", action="store_true", help="Process at most one ready queue step.")
    parser.add_argument("--analytics", action="store_true", help="Collect analytics without running the publishing queue.")
    args = parser.parse_args()
    if args.analytics:
        from app.analytics import AnalyticsWorker, analytics_configured

        if not analytics_configured():
            parser.exit(2, "Configure and explicitly enable Marketing Meta analytics before running collection.\n")
        worker = AnalyticsWorker()
    else:
        origin = media_origin()
        if not publishing_configured():
            parser.exit(2, "Configure and explicitly enable Marketing Meta publishing before running the worker.\n")
        worker = Worker(origin)
    try:
        while True:
            processed = worker.run_one()
            if args.once:
                return
            if not processed:
                time.sleep(2)
    except KeyboardInterrupt:
        return


if __name__ == "__main__":
    main()
