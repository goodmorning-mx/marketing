import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from cryptography.fernet import Fernet
from sqlalchemy import text
from sqlalchemy.orm import sessionmaker

from app.meta_delivery import DeliveryError
from app.publish_worker import Worker, claim_next, update_job
from test_postgres_self_service import (
    ORIGIN_HEADERS, PASSWORD, account_stack, client, register,
)

pytestmark = pytest.mark.skipif(not os.getenv("TEST_DATABASE_URL"), reason="requires PostgreSQL")


@pytest.fixture
def publishing(account_stack, monkeypatch):
    engine, mailbox = account_stack
    monkeypatch.setenv("MARKETING_META_PUBLISH_ENABLED", "true")
    monkeypatch.setenv("META_TOKEN_ENCRYPTION_KEY", Fernet.generate_key().decode())
    monkeypatch.setenv("MARKETING_META_MEDIA_ORIGIN", "https://media.example.net")
    browsers = []
    ids = []
    for number in range(2):
        email = f"step7-owner-{number}@example.net"
        register(mailbox, email)
        browser = client()
        result = browser.post("/auth/session/login", headers=ORIGIN_HEADERS,
                              json={"email": email, "password": PASSWORD})
        assert result.status_code == 200
        ids.append(result.json()["identity"]["organization_id"])
        browsers.append(browser)
    with engine.begin() as db:
        for platform, destination in [("facebook", "101"), ("instagram", "202")]:
            db.execute(text("""
                INSERT INTO platform_connections (
                  workspace_id, platform, status, remote_account_id, token_ciphertext
                ) VALUES (:workspace, :platform, 'connected', :destination, 'fixture')
            """), {"workspace": ids[0], "platform": platform, "destination": destination})
    try:
        yield engine, browsers[0], browsers[1], ids[0]
    finally:
        for browser in browsers:
            browser.close()


def make_item(engine, browser, workspace, kind="text", platforms=None):
    platforms = platforms or ["facebook"]
    headers = {**ORIGIN_HEADERS, "Idempotency-Key": str(uuid4())}
    campaign = browser.post("/workspace/campaigns", headers=headers, json={
        "name": "Fixture campaign", "platforms": platforms, "duration_days": 30, "posting_frequency": "medium",
    })
    assert campaign.status_code == 201, campaign.text
    campaign_id = campaign.json()["campaign"]["id"]
    body = {"kind": kind, "title": "Fixture content", "copy": "Approved caption", "platforms": platforms}
    if kind == "link":
        body["link_url"] = "https://example.net/test"
    response = browser.post(f"/workspace/campaigns/{campaign_id}/content", headers=headers, json=body)
    assert response.status_code == 201, response.text
    content = response.json()["content"]["id"]
    etag = response.headers["etag"]
    if kind in {"photo", "reel"}:
        media_type = "image/jpeg" if kind == "photo" else "video/mp4"
        with engine.begin() as db:
            db.execute(text("""
                INSERT INTO content_media (content_id, workspace_id, media_kind, media_type, filename,
                  media_bytes, size_bytes, sha256, metadata_json)
                VALUES (:content, :workspace, :kind, :type, 'fixture', :bytes, 12, :sha, '{}')
            """), {"content": content, "workspace": workspace, "kind": kind, "type": media_type,
                   "bytes": b"fixture-data", "sha": "a" * 64})
    for action in ("review", "approve"):
        response = browser.post(f"/workspace/content/{content}/{action}",
                                headers={**ORIGIN_HEADERS, "If-Match": etag})
        assert response.status_code == 200, response.text
        etag = response.headers["etag"]
    return content, etag, campaign_id


def submit(browser, content, etag, platforms=("facebook",), due=None, key=None):
    return browser.post(f"/workspace/content/{content}/deliveries",
                        headers={**ORIGIN_HEADERS, "If-Match": etag, "Idempotency-Key": key or str(uuid4())},
                        json={"platforms": platforms, "scheduled_at": due, "display_timezone": "America/Mexico_City"})


def states(browser, campaign_id):
    result = browser.get("/workspace/deliveries", params={"campaign_id": campaign_id})
    assert result.status_code == 200
    return {row["platform"]: row for row in result.json()["deliveries"]}


class GraphFixture:
    def __init__(self, now):
        self.now = now
        self.facebook_calls = 0
        self.instagram_calls = 0
        self.facebook_error = None
        self.instagram_error = None
        self.container = "FINISHED"
        self.quota = True
        self.media = None

    def send_facebook(self, job, item, token, media_url):
        self.facebook_calls += 1
        if self.facebook_error:
            raise DeliveryError(self.facebook_error)
        return "101_9001"

    def quota_available(self, job, token):
        return self.quota

    def create_container(self, job, item, token, media_url):
        if self.media:
            self.media(media_url)
        return "555"

    def container_status(self, job, token):
        return self.container

    def send_instagram(self, job, token):
        self.instagram_calls += 1
        if self.instagram_error:
            raise DeliveryError(self.instagram_error)
        return "9002"

    def confirm(self, job, token):
        return self.now, "https://www.instagram.com/p/fixture/"


def runner(engine):
    clock = [datetime.now(timezone.utc) + timedelta(seconds=10)]
    graph = GraphFixture(clock[0])
    worker = Worker("https://media.example.net", sessions=sessionmaker(engine),
                    provider=graph, token_loader=lambda *_: "fixture", clock=lambda: clock[0])
    return worker, graph, clock


def test_due_claim_restart_and_confirmed_destination(publishing):
    engine, owner, other, workspace = publishing
    content, etag, campaign = make_item(engine, owner, workspace, "link")
    worker, graph, clock = runner(engine)
    due = (clock[0] + timedelta(minutes=1)).isoformat()
    key = str(uuid4())
    first = submit(owner, content, etag, due=due, key=key)
    assert first.status_code == 202, first.text
    assert submit(owner, content, etag, due=due, key=key).json() == first.json()
    job_id = first.json()["deliveries"][0]["id"]
    assert states(other, campaign) == {}
    assert other.delete(f"/workspace/deliveries/{job_id}", headers=ORIGIN_HEADERS).status_code == 404
    assert not worker.run_one()
    clock[0] += timedelta(minutes=2)
    with worker.sessions.begin() as db:
        assert claim_next(db, clock[0])
    assert not worker.run_one()
    clock[0] += timedelta(minutes=2)
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(lambda _: worker.run_one(), range(2)))
    worker.run_one()
    result = states(owner, campaign)["facebook"]
    assert result["status"] == "published" and result["remote_post_id"] == "101_9001"
    assert result["published_at"] and graph.facebook_calls == 1


def test_cancellation_revoked_approval_and_disconnected_destination(publishing):
    engine, owner, _, workspace = publishing
    worker, graph, _ = runner(engine)
    for expected in ("cancelled_by_owner", "approval_revoked", "destination_disconnected"):
        content, etag, campaign = make_item(engine, owner, workspace)
        result = submit(owner, content, etag)
        assert result.status_code == 202, result.text
        job = result.json()["deliveries"][0]
        if expected == "cancelled_by_owner":
            assert owner.delete(f"/workspace/deliveries/{job['id']}", headers=ORIGIN_HEADERS).status_code == 200
        elif expected == "approval_revoked":
            result = owner.post(f"/workspace/content/{content}/return", headers={**ORIGIN_HEADERS, "If-Match": etag})
            assert result.status_code == 200
        else:
            with engine.begin() as db:
                db.execute(text("UPDATE platform_connections SET status='disconnected', generation=generation+1"))
        worker.run_one()
        result = states(owner, campaign)["facebook"]
        assert (result["status"], result["error_code"]) == ("cancelled", expected)
    assert graph.facebook_calls == 0


def test_provider_throttling_revoked_auth_and_ambiguous_fb(publishing):
    engine, owner, _, workspace = publishing
    worker, graph, clock = runner(engine)
    content, etag, campaign = make_item(engine, owner, workspace)
    assert submit(owner, content, etag).status_code == 202
    graph.facebook_error = "throttled"
    assert worker.run_one()
    assert states(owner, campaign)["facebook"]["status"] == "awaiting_confirmation"
    clock[0] += timedelta(hours=2)
    assert not worker.run_one()
    assert graph.facebook_calls == 1
    another, etag, campaign = make_item(engine, owner, workspace)
    assert submit(owner, another, etag).status_code == 202
    graph.facebook_error = "reconnect_required"
    assert worker.run_one()
    assert states(owner, campaign)["facebook"]["error_code"] == "reconnect_required"


def test_preflight_quota_retries_are_bounded(publishing):
    engine, owner, _, workspace = publishing
    worker, graph, clock = runner(engine)
    content, etag, campaign = make_item(engine, owner, workspace, "reel", ["instagram"])
    result = submit(owner, content, etag, ("instagram",))
    assert result.status_code == 202, result.text
    graph.quota = False
    for _ in range(4):
        assert worker.run_one()
        clock[0] += timedelta(minutes=20)
    assert not worker.run_one()
    assert states(owner, campaign)["instagram"]["status"] == "failed"
    assert graph.instagram_calls == 0


def test_ig_media_attempt_reconciliation_and_partial_result(publishing):
    engine, owner, other, workspace = publishing
    content, etag, campaign = make_item(engine, owner, workspace, "photo", ["facebook", "instagram"])
    worker, graph, clock = runner(engine)
    paths = []

    def fetch_grant(media_url):
        path = "/" + media_url.split("/", 3)[3]
        paths.append(path)
        result = other.get(path, headers={"Range": "bytes=2-5"})
        assert result.status_code == 206 and result.content == b"xtur"
        assert result.headers["cache-control"] == "private, no-store"
        assert other.head(path).headers["content-length"] == "12"

    graph.media = fetch_grant
    graph.instagram_error = "ambiguous"
    response = submit(owner, content, etag, ("facebook", "instagram"))
    assert response.status_code == 202, response.text
    for _ in range(4):
        worker.run_one()
    clock[0] += timedelta(minutes=2)
    assert worker.run_one()
    assert worker.run_one()
    graph.container = "PUBLISHED"
    clock[0] += timedelta(minutes=2)
    assert worker.run_one()
    result = states(owner, campaign)
    assert result["facebook"]["status"] == "published"
    assert (result["instagram"]["status"], result["instagram"]["error_code"]) == (
        "awaiting_confirmation", "published_id_unavailable")
    assert graph.instagram_calls == 1
    assert other.get(paths[0]).status_code == 404


def test_interrupted_mutation_never_resends(publishing):
    engine, owner, _, workspace = publishing
    worker, graph, clock = runner(engine)
    content, etag, campaign = make_item(engine, owner, workspace)
    result = submit(owner, content, etag)
    assert result.status_code == 202
    job_id = result.json()["deliveries"][0]["id"]
    with worker.sessions.begin() as db:
        claim_next(db, clock[0])
        update_job(db, job_id, status="publishing", phase="sending")
    clock[0] += timedelta(minutes=2)
    assert worker.run_one()
    assert states(owner, campaign)["facebook"]["status"] == "awaiting_confirmation"
    assert not worker.run_one() and graph.facebook_calls == 0


@pytest.mark.parametrize("kind, expected", [("photo", "published"), ("reel", "failed")])
def test_ig_publish_success_and_expired_container(publishing, kind, expected):
    engine, owner, _, workspace = publishing
    worker, graph, clock = runner(engine)
    content, etag, campaign = make_item(engine, owner, workspace, kind, ["instagram"])
    assert submit(owner, content, etag, ("instagram",)).status_code == 202
    assert worker.run_one()
    if expected == "failed":
        graph.container = "EXPIRED"
    clock[0] += timedelta(minutes=2)
    assert worker.run_one()
    if expected == "published":
        assert worker.run_one() and worker.run_one()
    delivery = states(owner, campaign)["instagram"]
    assert delivery["status"] == expected
    if expected == "published":
        assert delivery["remote_post_id"] == "9002" and graph.instagram_calls == 1
    else:
        assert delivery["error_code"] == "container_expired" and graph.instagram_calls == 0
