"""Workspace analytics reads. Provider calls run only in the supervised worker."""

from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.adapters import require_marketing_read
from app.analytics import METRICS, analytics_access, analytics_configured
from app.database import get_db

router = APIRouter()
PAGE_SIZE = 20
STALE_AFTER = timedelta(hours=48)


def analytics_result(db, target, access, enabled, now, generation, *, with_history):
    metrics = {}
    history = []
    snapshot = None
    if target is not None:
        rows = db.execute(text("""
            SELECT collected_at,period_start,period_end,coverage,metrics,observed_count
            FROM analytics_snapshots WHERE target_id=:target
            ORDER BY collection_day DESC LIMIT :limit
        """), {"target": target["id"], "limit": {
            "1d": 14, "7d": 7, "28d": 28, "30d": 30, "365d": 366, "lifetime": 366,
        }.get(target["period"], 14) if with_history else 1}).mappings().all()
        snapshot = next((row for row in rows if row["observed_count"]), None)
        if snapshot is None:
            snapshot = db.execute(text("""
                SELECT collected_at,period_start,period_end,coverage,metrics,observed_count
                FROM analytics_snapshots WHERE target_id=:target AND observed_count>0
                ORDER BY collection_day DESC LIMIT 1
            """), {"target": target["id"]}).mappings().first()
        if snapshot is None and rows:
            snapshot = rows[0]
        if snapshot is not None and snapshot["observed_count"]:
            metrics = snapshot["metrics"]
        if with_history:
            history = [{"at": row["period_end"] or row["collected_at"], "metrics": row["metrics"]}
                       for row in reversed(rows)]
    current = target is not None and target["connection_generation"] == generation
    status = access or ("disabled" if not enabled else target["status"] if current else "collecting")
    reason = access or ("disabled" if not enabled else target["reason"] if current else "")
    stale = bool(metrics and (status in {"failed", "unavailable", "disconnected", "disabled",
                                         "reconnect_required", "permission_required"}
                             or snapshot["collected_at"] < now - STALE_AFTER
                             or (snapshot["period_end"] and snapshot["period_end"] < now - timedelta(days=4))))
    return {
        "status": status, "reason": reason, "stale": stale, "metrics": metrics, "history": history,
        "collected_at": snapshot["collected_at"] if snapshot and metrics else None,
        "period_start": snapshot["period_start"] if snapshot else None,
        "period_end": snapshot["period_end"] if snapshot else None,
        "coverage": snapshot["coverage"] if snapshot else None,
        "last_attempt_at": target["last_attempt_at"] if target else None,
    }


@router.get("/workspace/analytics")
def read_analytics(
    response: Response,
    platform: Literal["facebook", "instagram"] = "facebook",
    view: Literal["account", "content"] = "account",
    period: Literal["1d", "7d", "28d", "30d", "365d", "lifetime"] = "7d",
    before: int | None = Query(None, ge=1, le=2147483647),
    identity=Depends(require_marketing_read),
    db: Session = Depends(get_db),
):
    workspace = identity.organization_id
    if not db.scalar(text("""
        SELECT 1 FROM gm_auth_memberships m JOIN gm_auth_users u ON u.id=m.user_id
        WHERE m.organization_id=:workspace AND m.user_id=:user AND u.is_active
          AND jsonb_exists(m.permissions::jsonb, 'workspace:read')
    """), {"workspace": workspace, "user": identity.user_id}):
        raise HTTPException(403, "Workspace access is no longer active.")
    response.headers["Cache-Control"] = "private, no-store"
    connection = db.execute(text("""
        SELECT * FROM platform_connections WHERE platform=:platform AND workspace_id=:workspace
    """), {"platform": platform, "workspace": workspace}).mappings().first()
    now = datetime.now(timezone.utc)
    enabled = analytics_configured()
    access = analytics_access(connection, now)
    envelope = {
        "platform": platform, "view": view, "period": period if view == "account" else "lifetime",
        "destination_name": connection["name"] if connection else None,
        "metric_names": METRICS[(platform, view)],
    }
    if connection is not None and view == "account" and platform == "facebook" and period in {"30d", "365d", "lifetime"}:
        unavailable = {"status": "unavailable", "reason": "unsupported_period", "stale": False,
                       "metrics": {}, "history": [], "collected_at": None, "period_start": None,
                       "period_end": None, "coverage": "unavailable", "last_attempt_at": None}
        return {**envelope, "state": "unavailable", "account": unavailable, "content": [], "next_before": None}
    if connection is None:
        return {**envelope, "state": "disconnected", "account": None, "content": [], "next_before": None}
    args = {"workspace": workspace, "connection": connection["id"], "destination": connection["remote_account_id"],
            "period": period, "platform": platform}
    if view == "account":
        target = db.execute(text("""
            SELECT * FROM analytics_targets WHERE workspace_id=:workspace AND connection_id=:connection
              AND destination_id=:destination AND platform=:platform AND subject='account' AND period=:period
        """), args).mappings().first()
        account = analytics_result(db, target, access, enabled, now, connection["generation"], with_history=True)
        return {**envelope, "state": account["status"], "account": account, "content": [], "next_before": None}
    rows = db.execute(text("""
        SELECT j.id, j.remote_post_id, j.published_at, j.permalink, j.content_revision,
               CASE WHEN i.revision=j.content_revision THEN i.title ELSE NULL END AS title
        FROM publish_jobs j JOIN content_items i ON i.id=j.content_id
        WHERE j.workspace_id=:workspace AND j.connection_id=:connection AND j.destination_id=:destination
          AND j.platform=:platform AND j.status='published' AND j.remote_post_id<>''
          AND j.published_at IS NOT NULL AND (CAST(:before AS INTEGER) IS NULL OR j.id<:before)
        ORDER BY j.id DESC LIMIT :limit
    """), {**args, "before": before, "limit": PAGE_SIZE+1}).mappings().all()
    page = rows[:PAGE_SIZE]
    targets = {}
    if page:
        targets = {row["subject_id"]: row for row in db.execute(text("""
            SELECT * FROM analytics_targets WHERE workspace_id=:workspace AND connection_id=:connection
              AND destination_id=:destination AND platform=:platform AND subject='content'
              AND subject_id = ANY(:ids)
        """), {**args, "ids": [row["id"] for row in page]}).mappings()}
    content = []
    for row in page:
        result = analytics_result(db, targets.get(row["id"]), access, enabled, now, connection["generation"], with_history=False)
        if access is None and enabled and row["published_at"] < now - timedelta(days=730):
            result.update(status="unavailable", reason="retention", stale=bool(result["metrics"]))
        content.append({**dict(row), "analytics": result})
    return {
        **envelope, "state": access or ("ready" if enabled else "disabled"),
        "account": None, "content": content,
        "next_before": page[-1]["id"] if len(rows) > PAGE_SIZE else None,
    }
