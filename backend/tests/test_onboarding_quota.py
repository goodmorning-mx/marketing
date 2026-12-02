import os
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path
from threading import Event
from uuid import uuid4

import psycopg
import pytest
from fastapi import HTTPException
from sqlalchemy.engine import make_url

from app import onboarding_quota, onboarding_usage
from app.onboarding_usage import ObservedUsage


pytestmark = pytest.mark.skipif(not os.getenv("TEST_DATABASE_URL"), reason="requires PostgreSQL")


@pytest.fixture
def quota_schema(monkeypatch):
    base_url = make_url(os.environ["TEST_DATABASE_URL"])
    schema = f"gm_onboarding_quota_{uuid4().hex}"
    root_url = base_url.render_as_string(hide_password=False).replace(
        "postgresql+psycopg://", "postgresql://", 1
    )
    with psycopg.connect(root_url) as root:
        root.execute(f'CREATE SCHEMA "{schema}"')
    schema_url = base_url.set(query={**base_url.query, "options": f"-csearch_path={schema}"})
    connection_url = schema_url.render_as_string(hide_password=False).replace(
        "postgresql+psycopg://", "postgresql://", 1
    )
    monkeypatch.setenv("DATABASE_URL", connection_url)
    with psycopg.connect(connection_url) as connection:
        connection.execute("CREATE TABLE gm_auth_organizations (id VARCHAR(128) PRIMARY KEY)")
        migration_dir = Path(__file__).parents[1] / "migrations"
        for filename in ("024_onboarding_usage.sql", "025_onboarding_usage_limits.sql"):
            connection.execute((migration_dir / filename).read_text(encoding="utf-8"), prepare=False)
        connection.execute("INSERT INTO gm_auth_organizations (id) VALUES ('org-a'), ('org-b')")
    try:
        yield connection_url
    finally:
        with psycopg.connect(root_url) as root:
            root.execute(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE')


def test_workspace_defaults_zero_and_missing_workspace(quota_schema):
    unlimited = onboarding_quota.read_quota("org-a")
    assert unlimited["monthly_generation_cap"] is None
    assert unlimited["used_generations"] == 0
    assert unlimited["period_start"].tzinfo is not None
    assert unlimited["period_start"].day == 1
    assert onboarding_quota.set_quota("org-a", 0)["monthly_generation_cap"] == 0
    with pytest.raises(HTTPException) as blocked:
        with onboarding_quota.generation_slot("org-a"):
            pytest.fail("zero-cap workspace must be blocked")
    assert blocked.value.status_code == 429

    # Separate workspace remains unlimited and can reserve independently.
    with onboarding_quota.generation_slot("org-b"):
        pass
    with pytest.raises(HTTPException) as missing:
        onboarding_quota.read_quota("no-such-org")
    assert missing.value.status_code == 404
    with pytest.raises(HTTPException) as missing_set:
        onboarding_quota.set_quota("no-such-org", 1)
    assert missing_set.value.status_code == 404


def test_generation_lock_serializes_cap_check_usage_and_next_request(quota_schema):
    onboarding_quota.set_quota("org-a", 1)
    entered = Event()
    release = Event()

    def first_generation():
        with onboarding_quota.generation_slot("org-a"):
            entered.set()
            assert release.wait(timeout=10)
            # Durable usage is written while the workspace lock is still held.
            assert onboarding_usage.record_usage(
                "org-a", "user-a", ObservedUsage("generation-1", "vendor/model:free")
            )

    with ThreadPoolExecutor(max_workers=1) as pool:
        pending = pool.submit(first_generation)
        assert entered.wait(timeout=10)
        with pytest.raises(HTTPException) as overlapping:
            with onboarding_quota.generation_slot("org-a"):
                pytest.fail("overlapping same-workspace slot should fail fast")
        assert overlapping.value.status_code == 429
        with pytest.raises(HTTPException) as concurrent_change:
            onboarding_quota.set_quota("org-a", 0)
        assert concurrent_change.value.status_code == 429
        # A different workspace uses a different advisory lock and remains available.
        with onboarding_quota.generation_slot("org-b"):
            pass
        release.set()
        pending.result(timeout=10)

    summary = onboarding_quota.read_quota("org-a")
    assert summary["used_generations"] == 1
    with pytest.raises(HTTPException) as at_cap:
        with onboarding_quota.generation_slot("org-a"):
            pytest.fail("usage committed before unlock should consume the cap")
    assert at_cap.value.status_code == 429


def test_provider_failure_releases_lock_and_month_is_utc(quota_schema):
    with pytest.raises(RuntimeError):
        with onboarding_quota.generation_slot("org-a"):
            raise RuntimeError("synthetic provider failure")
    with onboarding_quota.generation_slot("org-a"):
        pass

    start, end = onboarding_quota._utc_month_bounds(datetime(2027, 12, 31, 23, 59, tzinfo=UTC))
    assert start == datetime(2027, 12, 1, tzinfo=UTC)
    assert end == datetime(2028, 1, 1, tzinfo=UTC)

    start, end = onboarding_quota._utc_month_bounds()
    with psycopg.connect(quota_schema) as connection:
        connection.execute(
            """INSERT INTO goodmarketing_onboarding_usage
                   (organization_id, user_id, provider, generation_id, model, recorded_at)
               VALUES ('org-a','user-a','openrouter','at-start','m',%s),
                      ('org-a','user-a','openrouter','at-end','m',%s)""",
            (start, end),
        )
    # The current UTC month counts its lower boundary and excludes the upper boundary.
    assert onboarding_quota.read_quota("org-a")["used_generations"] == 1
