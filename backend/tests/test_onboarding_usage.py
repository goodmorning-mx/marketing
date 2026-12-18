import os
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from sqlalchemy.engine import make_url

from app import onboarding_usage
from app.onboarding_usage import ObservedUsage


pytestmark = pytest.mark.skipif(not os.getenv("TEST_DATABASE_URL"), reason="requires PostgreSQL")


@pytest.fixture
def usage_schema(monkeypatch):
    base_url = make_url(os.environ["TEST_DATABASE_URL"])
    schema = f"gm_onboarding_usage_{uuid4().hex}"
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
        migration = Path(__file__).parents[1] / "migrations" / "024_onboarding_usage.sql"
        connection.execute(migration.read_text(encoding="utf-8"), prepare=False)
        connection.execute("INSERT INTO gm_auth_organizations (id) VALUES ('org-a'), ('org-b')")
    try:
        yield connection_url
    finally:
        with psycopg.connect(root_url) as root:
            root.execute(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE')


def test_usage_records_are_workspace_scoped_and_preserve_unknown_metadata(usage_schema):
    first = ObservedUsage(generation_id="gen-shared", model="vendor/model:free")
    assert onboarding_usage.record_usage("org-a", "user-a", first) is True
    assert onboarding_usage.record_usage("org-a", "user-a", first) is False
    # Provider generation IDs are only deduplicated within a workspace.
    assert onboarding_usage.record_usage("org-b", "user-b", first) is True

    with psycopg.connect(usage_schema) as connection:
        rows = connection.execute(
            """SELECT organization_id, provider, input_tokens, output_tokens,
                      cached_tokens, provider_cost, customer_charge
               FROM goodmarketing_onboarding_usage ORDER BY organization_id"""
        ).fetchall()
    assert rows == [
        ("org-a", "openrouter", None, None, None, None, Decimal("0E-12")),
        ("org-b", "openrouter", None, None, None, None, Decimal("0E-12")),
    ]


def test_concurrent_duplicate_generation_creates_one_row(usage_schema):
    usage = ObservedUsage(
        generation_id="gen-concurrent", model="vendor/model:free",
        input_tokens=24, output_tokens=7, cached_tokens=5, provider_cost=Decimal("0.0000123"),
    )
    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(lambda _: onboarding_usage.record_usage("org-a", "user-a", usage), range(16)))
    assert sum(results) == 1
    with psycopg.connect(usage_schema) as connection:
        row = connection.execute(
            """SELECT input_tokens, output_tokens, cached_tokens, provider_cost,
                      customer_charge, user_id
               FROM goodmarketing_onboarding_usage WHERE organization_id='org-a'"""
        ).fetchone()
    assert row == (24, 7, 5, Decimal("0.000012300000"), Decimal("0E-12"), "user-a")


def test_usage_is_removed_with_workspace(usage_schema):
    usage = ObservedUsage(generation_id="gen-delete", model="vendor/model:free")
    assert onboarding_usage.record_usage("org-a", "user-a", usage)
    with psycopg.connect(usage_schema) as connection:
        connection.execute("DELETE FROM gm_auth_organizations WHERE id='org-a'")
        remaining = connection.execute(
            "SELECT organization_id FROM goodmarketing_onboarding_usage"
        ).fetchall()
    assert remaining == []
