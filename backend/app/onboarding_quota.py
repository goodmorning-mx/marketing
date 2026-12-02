"""Workspace-scoped monthly caps for onboarding assistant generations."""
from __future__ import annotations

from contextlib import contextmanager
from datetime import UTC, datetime
from typing import Iterator

import psycopg
from fastapi import HTTPException

from app.onboarding_usage import _connection


def _utc_month_bounds(now: datetime | None = None) -> tuple[datetime, datetime]:
    current = now or datetime.now(UTC)
    if current.tzinfo is None:
        raise ValueError("now must be timezone-aware")
    current = current.astimezone(UTC)
    start = datetime(current.year, current.month, 1, tzinfo=UTC)
    if current.month == 12:
        end = datetime(current.year + 1, 1, 1, tzinfo=UTC)
    else:
        end = datetime(current.year, current.month + 1, 1, tzinfo=UTC)
    return start, end


def _quota_snapshot(connection, organization_id: str) -> dict:
    start, end = _utc_month_bounds()
    row = connection.execute(
        """SELECT q.monthly_generation_cap,
                  (SELECT count(*) FROM goodmarketing_onboarding_usage u
                   WHERE u.organization_id = o.id
                     AND u.recorded_at >= %s AND u.recorded_at < %s) AS used_generations
           FROM gm_auth_organizations o
           LEFT JOIN goodmarketing_onboarding_usage_limits q ON q.organization_id = o.id
           WHERE o.id = %s""",
        (start, end, organization_id),
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Workspace not found.")
    return {
        "monthly_generation_cap": row["monthly_generation_cap"],
        "used_generations": row["used_generations"],
        "period_start": start,
        "period_end": end,
    }


def read_quota(organization_id: str) -> dict:
    """Return the workspace's monthly cap and current UTC-month usage."""
    try:
        with _connection() as connection:
            return _quota_snapshot(connection, organization_id)
    except psycopg.Error as exc:
        raise HTTPException(status_code=503, detail="Usage storage is temporarily unavailable.") from exc


@contextmanager
def _workspace_lock(organization_id: str) -> Iterator[psycopg.Connection]:
    # Closing this dedicated session releases ownership on every exit path.
    # Autocommit avoids leaving a transaction open during the provider request.
    try:
        with _connection() as connection:
            connection.autocommit = True
            row = connection.execute(
                "SELECT pg_try_advisory_lock(hashtextextended(%s, 0)) AS acquired",
                (f"goodmarketing:onboarding-quota:v1:{organization_id}",),
            ).fetchone()
            if not row["acquired"]:
                raise HTTPException(status_code=429, detail="An onboarding generation is already in progress.")
            yield connection
    except psycopg.Error as exc:
        raise HTTPException(status_code=503, detail="Usage storage is temporarily unavailable.") from exc


def set_quota(organization_id: str, monthly_generation_cap: int | None) -> dict:
    """Set a workspace cap; None means unlimited and zero disables generations."""
    with _workspace_lock(organization_id) as connection:
        row = connection.execute(
            """INSERT INTO goodmarketing_onboarding_usage_limits
                   (organization_id, monthly_generation_cap, updated_at)
               SELECT id, %s, now() FROM gm_auth_organizations WHERE id = %s
               ON CONFLICT (organization_id) DO UPDATE SET
                   monthly_generation_cap = EXCLUDED.monthly_generation_cap,
                   updated_at = now()
               RETURNING organization_id""",
            (monthly_generation_cap, organization_id),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Workspace not found.")
        return _quota_snapshot(connection, organization_id)


@contextmanager
def generation_slot(organization_id: str) -> Iterator[None]:
    """Keep the workspace lock through the provider call and durable usage write."""
    with _workspace_lock(organization_id) as connection:
        quota = _quota_snapshot(connection, organization_id)
        cap = quota["monthly_generation_cap"]
        if cap is not None and quota["used_generations"] >= cap:
            raise HTTPException(status_code=429, detail="The workspace onboarding generation limit has been reached.")
        yield
