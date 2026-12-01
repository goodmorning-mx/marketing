"""PostgreSQL queue and snapshots for workspace Meta insights."""

import json
import os
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from cryptography.fernet import Fernet
from sqlalchemy import text

from app.database import SessionLocal
from app.meta_delivery import DeliveryError
from app.publish_worker import default_token

LEASE = timedelta(minutes=3)
CADENCE = timedelta(hours=24)
RETRY_DELAYS = (300, 900, 3600)
MAX_TARGET_BATCH = 30
METRICS = {
    ("facebook", "account"): ("page_media_view", "page_total_media_view_unique"),
    ("facebook", "content"): ("post_media_view", "post_total_media_view_unique", "post_reactions_by_type_total"),
    ("instagram", "account"): ("reach", "total_interactions"),
    ("instagram", "content"): ("views", "reach", "total_interactions"),
}
SCOPES = {
    "facebook": {"read_insights", "pages_read_engagement"},
    "instagram": {"instagram_business_basic", "instagram_business_manage_insights"},
}


def analytics_configured():
    if os.getenv("MARKETING_META_ANALYTICS_ENABLED") != "true":
        return False
    try:
        Fernet(os.getenv("META_TOKEN_ENCRYPTION_KEY", "").encode())
    except (ValueError, TypeError):
        return False
    return True


def analytics_access(connection, now):
    if connection is None or connection["status"] in {"disconnected", "not_connected"}:
        return "disconnected"
    if (connection["status"] != "connected" or not connection["token_ciphertext"] or
            (connection["token_expires_at"] and connection["token_expires_at"] <= now)):
        return "reconnect_required"
    scopes = SCOPES[connection["platform"]]
    if connection["platform"] == "instagram" and connection.get("onboarding_method") in {"unified", "facebook_page"}:
        scopes = {"instagram_basic", "instagram_manage_insights"}
    if (not scopes.issubset(connection["scopes"])
            or (connection["platform"] == "facebook" and not connection["page_can_analyze"])):
        return "permission_required"
    return None


def discover_targets(db, now):
    params = {"now": now, "limit": MAX_TARGET_BATCH}
    db.execute(text("""
        INSERT INTO analytics_targets (workspace_id, connection_id, destination_id, platform,
                                       subject, subject_id, period, next_action_at)
        SELECT p.workspace_id, p.id, p.remote_account_id, p.platform, 'account', 0, periods.period, :now
        FROM platform_connections p CROSS JOIN (VALUES ('1d'),('7d'),('28d'),('30d'),('365d'),('lifetime')) periods(period)
        WHERE p.workspace_id IS NOT NULL AND p.status='connected'
          AND (p.platform='instagram' OR periods.period IN ('1d','7d','28d'))
          AND NOT EXISTS (SELECT 1 FROM analytics_targets t WHERE t.connection_id=p.id
            AND t.workspace_id=p.workspace_id AND t.destination_id=p.remote_account_id
            AND t.subject='account' AND t.subject_id=0 AND t.period=periods.period)
        ORDER BY p.id,periods.period LIMIT :limit
        ON CONFLICT DO NOTHING
    """), params)
    db.execute(text("""
        INSERT INTO analytics_targets (workspace_id, connection_id, destination_id, platform,
                                       subject, subject_id, period, next_action_at)
        SELECT p.workspace_id, p.id, p.remote_account_id, p.platform, 'content', j.id, 'lifetime', :now
        FROM platform_connections p JOIN publish_jobs j
          ON j.workspace_id=p.workspace_id AND j.connection_id=p.id
          AND j.destination_id=p.remote_account_id AND j.platform=p.platform
        WHERE p.workspace_id IS NOT NULL AND p.status='connected' AND j.status='published'
          AND j.published_at >= CAST(:now AS TIMESTAMPTZ) - interval '2 years' AND j.remote_post_id <> ''
          AND NOT EXISTS (SELECT 1 FROM analytics_targets t WHERE t.connection_id=p.id
            AND t.workspace_id=p.workspace_id AND t.destination_id=p.remote_account_id
            AND t.subject='content' AND t.subject_id=j.id AND t.period='lifetime')
        ORDER BY j.published_at DESC,j.id LIMIT :limit
        ON CONFLICT DO NOTHING
    """), params)


def claim_next(db, now):
    row = db.execute(text("""
        SELECT t.id FROM analytics_targets t JOIN platform_connections p
          ON p.id=t.connection_id AND p.workspace_id=t.workspace_id
          AND p.remote_account_id=t.destination_id AND p.platform=t.platform
        WHERE p.status='connected' AND (t.next_action_at <= :now OR t.connection_generation<>p.generation)
          AND (p.analytics_retry_after IS NULL OR p.analytics_retry_after <= :now)
          AND (t.lease_until IS NULL OR t.lease_until <= :now)
        ORDER BY t.next_action_at,t.id LIMIT 1 FOR UPDATE OF t SKIP LOCKED
    """), {"now": now}).scalar_one_or_none()
    if row is None:
        return None
    claim = str(uuid4())
    db.execute(text("""
        UPDATE analytics_targets SET status='collecting', reason='', claim_id=:claim,
          claimed_at=:now, lease_until=:lease WHERE id=:id
    """), {"claim": claim, "id": row, "now": now, "lease": now + LEASE})
    return row, claim


def complete_target(db, target_id, now, status, reason="", *, next_at=None, attempts=0):
    db.execute(text("""
        UPDATE analytics_targets SET status=:status, reason=:reason, next_action_at=:next,
          last_attempt_at=:now, attempts=:attempts, claim_id=NULL, claimed_at=NULL, lease_until=NULL
        WHERE id=:id
    """), {"id": target_id, "status": status, "reason": reason, "next": next_at or now + CADENCE,
           "attempts": attempts, "now": now})


def save_snapshot(db, target, sample, now):
    # Allow only the agreed metrics. JSON null stays distinct from numeric zero.
    contract = METRICS[(target["platform"], target["subject"])]
    values = {name: sample["values"].get(name) for name in contract}
    if any(value is not None and (type(value) is not int or value < 0) for value in values.values()):
        raise ValueError("Invalid normalized metric value.")
    observed = sum(value is not None for value in values.values())
    db.execute(text("""
        INSERT INTO analytics_snapshots (target_id,collection_day,collected_at,period_start,period_end,
          coverage,metrics,observed_count)
        VALUES (:id,:day,:now,:start,:end,:coverage,CAST(:metrics AS JSONB),:observed)
        ON CONFLICT (target_id,collection_day) DO UPDATE
          SET collected_at=EXCLUDED.collected_at, period_start=EXCLUDED.period_start,
            period_end=EXCLUDED.period_end, coverage=EXCLUDED.coverage, metrics=EXCLUDED.metrics,
            observed_count=EXCLUDED.observed_count
          WHERE EXCLUDED.observed_count > 0 OR analytics_snapshots.observed_count=0
    """), {"id": target["id"], "day": target["claimed_at"].astimezone(timezone.utc).date(), "now": now,
           "start": sample["period_start"], "end": sample["period_end"], "coverage": sample["coverage"],
           "metrics": json.dumps(values), "observed": observed})
    complete_target(db, target["id"], now, "ready" if observed else "unavailable", "" if observed else "provider_empty")


def retry_seconds(attempts, requested):
    delay = RETRY_DELAYS[min(attempts, len(RETRY_DELAYS)-1)]
    return min(86400, max(delay, requested or 0))


class AnalyticsWorker:
    def __init__(self, *, sessions=SessionLocal, provider=None, token_loader=default_token, clock=None):
        self.sessions = sessions
        self.provider = provider
        self.token_loader = token_loader
        self.clock = clock or (lambda: datetime.now(timezone.utc))
        self.next_discovery_at = None

    def run_one(self):
        now = self.clock()
        if self.next_discovery_at is None or self.next_discovery_at <= now:
            with self.sessions.begin() as db:
                discover_targets(db, now)
            self.next_discovery_at = now + timedelta(seconds=30)
        with self.sessions.begin() as db:
            claim = claim_next(db, now)
        if claim is None:
            return False
        with self.sessions.begin() as db:
            target = db.execute(text("""
                SELECT * FROM analytics_targets WHERE id=:id AND claim_id=:claim FOR UPDATE
            """), {"id": claim[0], "claim": claim[1]}).mappings().first()
            if target is not None:
                self.collect(db, target, self.clock())
        return True

    def collect(self, db, target, now):
        from app.meta_insights import AnalyticsError, MetaInsights

        connection = db.execute(text("""
            SELECT * FROM platform_connections WHERE id=:id AND workspace_id=:workspace
              AND remote_account_id=:destination AND platform=:platform FOR UPDATE
        """), {"id": target["connection_id"], "workspace": target["workspace_id"],
               "destination": target["destination_id"], "platform": target["platform"]}).mappings().first()
        if connection and target["connection_generation"] != connection["generation"]:
            target = {**target, "attempts": 0}
            db.execute(text("UPDATE analytics_targets SET connection_generation=:generation, attempts=0 WHERE id=:id"),
                       {"generation": connection["generation"], "id": target["id"]})
        state = analytics_access(connection, now)
        if state:
            complete_target(db, target["id"], now, state, state)
            return
        cooldown = connection["analytics_retry_after"]
        if cooldown and cooldown > now:
            complete_target(db, target["id"], now, "collecting", "throttled",
                            next_at=cooldown, attempts=target["attempts"])
            return
        remote_id = target["destination_id"]
        if target["subject"] == "content":
            published = db.execute(text("""
                SELECT remote_post_id,published_at FROM publish_jobs WHERE id=:id AND workspace_id=:workspace
                  AND connection_id=:connection AND destination_id=:destination AND platform=:platform
                  AND status='published' AND remote_post_id <> '' AND published_at IS NOT NULL
            """), {"id": target["subject_id"], "workspace": target["workspace_id"], "connection": target["connection_id"],
                   "destination": target["destination_id"], "platform": target["platform"]}).first()
            if published is None or published.published_at < now - timedelta(days=730):
                complete_target(db, target["id"], now, "unavailable", "retention")
                return
            remote_id = published.remote_post_id
        try:
            method = connection.get("onboarding_method", "legacy")
            if method in {"unified", "facebook_page"}:
                from app.meta_connections import open_publish_token

                token = open_publish_token(connection, now, purpose="insights_token")
            else:
                token = self.token_loader(db, connection, now)
            if not token:
                raise AnalyticsError("reconnect_required")
            if self.provider is None:
                self.provider = MetaInsights()
            options = {"method": method} if method in {"unified", "facebook_page"} else {}
            sample = self.provider.collect(target["platform"], token, remote_id, target["subject"], target["period"], now, **options)
            save_snapshot(db, target, sample, self.clock())
        except (AnalyticsError, DeliveryError) as exc:
            code = exc.code if isinstance(exc, AnalyticsError) else exc.reason
            if code == "reconnect_required":
                db.execute(text("""
                    UPDATE platform_connections SET status='reconnect_required', generation=generation+1
                    WHERE id=:id AND generation=:generation
                """), {"id": connection["id"], "generation": connection["generation"]})
            after = getattr(exc, "retry_after", None)
            finished_at = self.clock()
            if code == "throttled":
                seconds = retry_seconds(target["attempts"], after)
                db.execute(text("""
                    UPDATE platform_connections SET analytics_retry_after =
                        GREATEST(analytics_retry_after, :next) WHERE id=:id
                """), {"id": connection["id"], "next": finished_at + timedelta(seconds=seconds)})
            self.handle_error(db, target, finished_at, code, after)
        except (ValueError, KeyError, TypeError):
            self.handle_error(db, target, self.clock(), "provider_rejected", None)

    @staticmethod
    def handle_error(db, target, now, reason, retry_after):
        attempts = target["attempts"]
        if reason in {"throttled", "retryable"} and attempts < len(RETRY_DELAYS):
            delay = retry_seconds(attempts, retry_after)
            complete_target(db, target["id"], now, "collecting", reason,
                            next_at=now + timedelta(seconds=delay), attempts=attempts + 1)
        elif reason in {"reconnect_required", "permission_required"}:
            complete_target(db, target["id"], now, reason, reason)
        elif reason == "threshold":
            complete_target(db, target["id"], now, "unavailable", reason)
        elif reason == "unsupported_period":
            complete_target(db, target["id"], now, "unavailable", reason)
        else:
            complete_target(db, target["id"], now, "failed", reason)
