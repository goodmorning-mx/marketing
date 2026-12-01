import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from cryptography.fernet import Fernet
from sqlalchemy import text
from sqlalchemy.orm import sessionmaker

from app.analytics import AnalyticsWorker, claim_next, discover_targets
from app.meta_insights import AnalyticsError
from test_postgres_self_service import ORIGIN_HEADERS, PASSWORD, account_stack, client, register

pytestmark = pytest.mark.skipif(not os.getenv("TEST_DATABASE_URL"), reason="requires PostgreSQL")


@pytest.fixture
def insights(account_stack, monkeypatch):
    engine, mailbox = account_stack
    monkeypatch.setenv("MARKETING_META_ANALYTICS_ENABLED", "true")
    monkeypatch.setenv("META_TOKEN_ENCRYPTION_KEY", Fernet.generate_key().decode())
    monkeypatch.delenv("MARKETING_META_PUBLISH_ENABLED", raising=False)
    browsers = []
    organizations = []
    for index in range(2):
        email = f"analytics-owner-{index}@example.net"
        register(mailbox, email)
        browser = client()
        result = browser.post("/auth/session/login", headers=ORIGIN_HEADERS,
                              json={"email": email, "password": PASSWORD})
        assert result.status_code == 200
        browsers.append(browser)
        organizations.append(result.json()["identity"]["organization_id"])
    with engine.begin() as db:
        connection = db.scalar(text("""
            INSERT INTO platform_connections(workspace_id,platform,remote_account_id,status,
              token_ciphertext,scopes,page_can_analyze,name)
            VALUES (:workspace,'facebook','111','connected','synthetic',
              ARRAY['read_insights','pages_read_engagement'],true,'Fixture Page')
            RETURNING id
        """), {"workspace": organizations[0]})
    try:
        yield engine, browsers[0], browsers[1], organizations[0], connection
    finally:
        for browser in browsers:
            browser.close()


class InsightsFixture:
    def __init__(self):
        self.calls = []
        self.failure = None
        self.empty = False

    def collect(self, platform, token, remote, subject, period, as_of):
        assert token == "synthetic-token"
        self.calls.append((platform, remote, subject, period))
        if self.failure:
            raise self.failure
        if subject == "account":
            days = {"1d": 1, "7d": 7, "28d": 28}.get(period, 7)
            return {"values": {"page_media_view": None if self.empty else 0,
                               "page_total_media_view_unique": None},
                    "coverage": "delayed_or_unavailable; paid_and_organic",
                    "period_start": as_of - timedelta(days=days), "period_end": as_of}
        return {"values": {"post_media_view": 12, "post_total_media_view_unique": 7,
                           "post_reactions_by_type_total": 3}, "coverage": "reported; paid_and_organic",
                "period_start": None, "period_end": as_of}


def setup_worker(engine):
    now = [datetime.now(timezone.utc) + timedelta(seconds=20)]
    provider = InsightsFixture()
    worker = AnalyticsWorker(sessions=sessionmaker(engine), provider=provider,
                             clock=lambda: now[0], token_loader=lambda *_: "synthetic-token")
    return worker, provider, now


def account(browser, period="7d"):
    response = browser.get("/workspace/analytics", params={"period": period})
    assert response.status_code == 200, response.text
    return response.json()


def test_claims_survive_restart_and_preserve_reported_zero_and_isolation(insights):
    engine, owner, other, _, _ = insights
    worker, provider, now = setup_worker(engine)
    assert account(owner)["state"] == "collecting"
    assert account(other)["state"] == "disconnected"
    with worker.sessions.begin() as db:
        discover_targets(db, now[0])
        assert claim_next(db, now[0])
    assert worker.run_one()
    assert not worker.run_one()
    now[0] += timedelta(minutes=4)
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda _: worker.run_one(), range(2)))
    assert len(provider.calls) == 2
    for period in ("1d", "7d"):
        result = account(owner, period)["account"]
        assert result["status"] == "ready"
        assert result["metrics"] == {"page_media_view": 0, "page_total_media_view_unique": None}
        assert len(result["history"]) == 1 and result["period_end"]
    assert account(other)["account"] is None
    with engine.begin() as db:
        assert db.scalar(text("SELECT count(*) FROM analytics_snapshots")) == 2


def test_retries_preserve_last_success_and_disconnect_stops_collection(insights):
    engine, owner, _, _, connection = insights
    worker, provider, now = setup_worker(engine)
    assert worker.run_one() and worker.run_one()
    before = account(owner)["account"]
    with engine.begin() as db:
        db.execute(text("UPDATE analytics_targets SET next_action_at=:now WHERE period='7d'"), {"now": now[0]})
    provider.failure = AnalyticsError("throttled", retry_after=600)
    assert worker.run_one()
    assert account(owner)["account"]["reason"] == "throttled"
    assert not worker.run_one()
    for delay in (601, 901, 3601):
        now[0] += timedelta(seconds=delay)
        assert worker.run_one()
    failed = account(owner)["account"]
    assert failed["status"] == "failed" and failed["stale"]
    assert failed["collected_at"] == before["collected_at"] and failed["metrics"] == before["metrics"]
    seen = len(provider.calls)
    with engine.begin() as db:
        db.execute(text("UPDATE platform_connections SET status='disconnected' WHERE id=:conn"), {"conn": connection})
    now[0] += timedelta(days=2)
    assert not worker.run_one()
    assert len(provider.calls) == seen and account(owner)["account"]["status"] == "disconnected"


def test_eligible_permissions_threshold_and_revoked_token(insights):
    engine, owner, _, _, connection = insights
    worker, provider, now = setup_worker(engine)
    with engine.begin() as db:
        db.execute(text("UPDATE platform_connections SET page_can_analyze=false WHERE id=:conn"), {"conn": connection})
    assert worker.run_one() and worker.run_one()
    assert not provider.calls and account(owner)["state"] == "permission_required"
    with engine.begin() as db:
        db.execute(text("UPDATE platform_connections SET page_can_analyze=true WHERE id=:conn"), {"conn": connection})
        db.execute(text("UPDATE analytics_targets SET next_action_at=:now WHERE period='7d'"), {"now": now[0]})
    provider.failure = AnalyticsError("threshold")
    assert worker.run_one()
    assert account(owner)["account"]["reason"] == "threshold"
    with engine.begin() as db:
        db.execute(text("UPDATE analytics_targets SET next_action_at=:now WHERE period='7d'"), {"now": now[0]})
    provider.failure = AnalyticsError("reconnect_required")
    assert worker.run_one()
    result = account(owner)["account"]
    assert result["status"] == "reconnect_required" and result["metrics"] == {}
    assert not worker.run_one()


def test_only_provider_confirmed_content_is_collected_and_paginated(insights):
    engine, owner, other, workspace, connection = insights
    worker, provider, now = setup_worker(engine)
    with engine.begin() as db:
        campaign = db.scalar(text("""
            INSERT INTO campaigns (workspace_id,name,objective,key_message,start_date,end_date,
              success_metrics,platforms,status) VALUES (:workspace,'Fixture','','','','','','[]','draft') RETURNING id
        """), {"workspace": workspace})
        for index in range(22):
            item = db.scalar(text("""
                INSERT INTO content_items (campaign_id,title,copy,asset_name,platforms,variants,status,kind)
                VALUES (:campaign,:title,'Fixture','','["facebook"]','{}','draft','text') RETURNING id
            """), {"campaign": campaign, "title": f"Fixture {index}"})
            db.execute(text("""
                INSERT INTO publish_jobs (content_id,workspace_id,connection_id,platform,status,remote_post_id,
                  destination_id,content_revision,published_at,error_code,error_message)
                VALUES (:item,:workspace,:connection,'facebook',:status,:post,'111',:revision,:published,'','')
            """), {"item": item, "workspace": workspace, "connection": connection,
                   "status": "published" if index else "awaiting_confirmation", "post": f"111_{index}",
                   "published": now[0] if index else None, "revision": 2 if index == 21 else 1})
    for _ in range(4):
        assert worker.run_one()
    first = owner.get("/workspace/analytics?view=content").json()
    assert len(first["content"]) == 20 and first["next_before"]
    assert first["content"][0]["title"] is None and first["content"][0]["content_revision"] == 2
    last = owner.get("/workspace/analytics", params={"view": "content", "before": first["next_before"]}).json()
    assert len(last["content"]) == 1 and last["next_before"] is None
    assert all(row["remote_post_id"] != "111_0" for row in first["content"] + last["content"])
    assert other.get("/workspace/analytics?view=content").json()["content"] == []
    assert any(call[2:] == ("content", "lifetime") for call in provider.calls)


def test_delayed_result_and_expired_credentials_keep_last_report(insights):
    engine, owner, _, _, connection = insights
    worker, provider, now = setup_worker(engine)
    assert worker.run_one() and worker.run_one()
    original = account(owner)["account"]
    now[0] += timedelta(days=1, seconds=1)
    provider.empty = True
    assert worker.run_one() and worker.run_one()
    result = account(owner)["account"]
    assert result["status"] == "unavailable" and result["reason"] == "provider_empty" and result["stale"]
    assert result["collected_at"] == original["collected_at"] and result["metrics"]["page_media_view"] == 0
    assert len(result["history"]) == 2 and result["history"][-1]["metrics"]["page_media_view"] is None
    with engine.begin() as db:
        db.execute(text("UPDATE platform_connections SET token_expires_at=now()-interval '1 second' WHERE id=:id"),
                   {"id": connection})
    assert account(owner)["state"] == "reconnect_required"
    now[0] += timedelta(days=1, seconds=1)
    calls = len(provider.calls)
    assert worker.run_one() and worker.run_one()
    assert len(provider.calls) == calls
    assert account(owner)["account"]["metrics"] == original["metrics"]


def test_analytics_and_publishing_gates_are_independent(insights, monkeypatch):
    from app.analytics import analytics_configured
    from app.publish_worker import publishing_configured

    assert analytics_configured()
    assert not publishing_configured()
    monkeypatch.delenv("MARKETING_META_ANALYTICS_ENABLED")
    assert not analytics_configured()
    assert account(insights[1])["state"] == "disabled"
