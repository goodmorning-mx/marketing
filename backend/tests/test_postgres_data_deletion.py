import os
from uuid import UUID

import pytest
from sqlalchemy import text

from app import data_deletion
from test_postgres_publish_worker import make_item, publishing, submit
from test_postgres_self_service import ORIGIN_HEADERS, PASSWORD, account_stack, client, register


pytestmark = pytest.mark.skipif(not os.getenv("TEST_DATABASE_URL"), reason="requires PostgreSQL")


def login(browser, email):
    assert browser.post("/auth/session/login", headers=ORIGIN_HEADERS,
                        json={"email": email, "password": PASSWORD}).status_code == 200
    return browser.get("/auth/session/me").json()


def test_verified_deletion_request_preserves_other_workspace_and_receipt(account_stack):
    engine, mailbox = account_stack
    email = "deletion-owner@example.net"
    other_email = "deletion-other@example.net"
    register(mailbox, email)
    register(mailbox, other_email)
    endpoint = "/auth/data-deletion/"
    with client() as owner, client() as other, client() as signed_out:
        first = login(owner, email)
        second = login(other, other_email)
        payload = {"scope": "account", "password": PASSWORD}
        assert signed_out.post(endpoint + "request", headers=ORIGIN_HEADERS, json=payload).status_code == 401
        assert owner.post(endpoint + "request", headers={"Origin": "https://example.net"},
                          json=payload).status_code == 403
        assert owner.post(endpoint + "request", headers=ORIGIN_HEADERS,
                          json={**payload, "password": "incorrect-password"}).status_code == 403
        requested = owner.post(endpoint + "request", headers=ORIGIN_HEADERS, json=payload)
        assert requested.status_code == 202, requested.text
        result = requested.json()
        assert result["status"] == "pending"
        assert owner.post(endpoint + "request", headers=ORIGIN_HEADERS, json=payload).status_code == 409
        assert signed_out.post(endpoint + "status", headers=ORIGIN_HEADERS,
                               json={"receipt": "x" * 43}).status_code == 404
        status = signed_out.post(endpoint + "status", headers=ORIGIN_HEADERS, json={"receipt": result["receipt"]}).json()
        assert status["status"] == "pending" and "user_id" not in status
        data_deletion.fulfill(UUID(result["id"]), database=engine)
        finished = signed_out.post(endpoint + "status", headers=ORIGIN_HEADERS,
                                   json={"receipt": result["receipt"]}).json()
        assert finished["status"] == "completed" and finished["completed_at"]
        assert owner.get("/auth/session/me").status_code == 401
        assert other.get("/auth/session/me").status_code == 200
        with engine.begin() as db:
            assert db.scalar(text("SELECT count(*) FROM gm_auth_organizations WHERE id=:workspace"),
                             {"workspace": first["organization_id"]}) == 0
            assert db.scalar(text("SELECT count(*) FROM gm_auth_organizations WHERE id=:workspace"),
                             {"workspace": second["organization_id"]}) == 1
            evidence = db.execute(text("SELECT receipt_digest,user_id,workspace_id FROM goodmarketing_data_deletion_requests")).one()
            assert len(evidence.receipt_digest) == 64 and result["receipt"] not in evidence.receipt_digest
            assert evidence.user_id is None and evidence.workspace_id is None


def test_destination_erasure_keeps_auth_and_other_connection(account_stack):
    engine, mailbox = account_stack
    email = "deletion-destination@example.net"
    register(mailbox, email)
    with client() as owner:
        identity = login(owner, email)
        with engine.begin() as db:
            db.execute(text("""
                INSERT INTO platform_connections(workspace_id,platform,remote_account_id,status,name,token_ciphertext)
                VALUES (:workspace,'facebook','123','connected','Page','synthetic-facebook'),
                       (:workspace,'instagram','456','connected','Creator','synthetic-instagram')
            """), {"workspace": identity["organization_id"]})
        response = owner.post("/auth/data-deletion/request", headers=ORIGIN_HEADERS,
                              json={"scope": "instagram", "password": PASSWORD})
        assert response.status_code == 202
        data_deletion.fulfill(UUID(response.json()["id"]), database=engine)
        assert owner.get("/auth/session/me").status_code == 200
        with engine.begin() as db:
            assert db.execute(text("SELECT platform FROM platform_connections")).scalars().all() == ["facebook"]
        response = owner.post("/auth/data-deletion/request", headers=ORIGIN_HEADERS,
                              json={"scope": "facebook", "password": PASSWORD})
        data_deletion.decline(UUID(response.json()["id"]), "withdrawn", database=engine)
        status = owner.post("/auth/data-deletion/status", headers=ORIGIN_HEADERS,
                            json={"receipt": response.json()["receipt"]}).json()
        assert status["status"] == "declined" and status["disposition"] == "withdrawn"
        with engine.begin() as db:
            assert db.execute(text("SELECT platform FROM platform_connections")).scalars().all() == ["facebook"]


def test_unresolved_provider_send_holds_deletion(publishing):
    engine, owner, _, workspace = publishing
    content, etag, _ = make_item(engine, owner, workspace)
    assert submit(owner, content, etag).status_code == 202
    response = owner.post("/auth/data-deletion/request", headers=ORIGIN_HEADERS,
                          json={"scope": "facebook", "password": PASSWORD})
    assert response.status_code == 202
    request_id = UUID(response.json()["id"])
    with engine.begin() as db:
        db.execute(text("UPDATE publish_jobs SET status='publishing',phase='sending'"))
    with pytest.raises(ValueError, match="unresolved"):
        data_deletion.fulfill(request_id, database=engine, provider_outcomes_reviewed=True)
    with engine.begin() as db:
        assert db.scalar(text("SELECT count(*) FROM platform_connections")) == 2
        db.execute(text("UPDATE publish_jobs SET status='awaiting_confirmation',phase='complete'"))
    with pytest.raises(ValueError, match="ambiguous"):
        data_deletion.fulfill(request_id, database=engine)
    data_deletion.fulfill(request_id, database=engine, provider_outcomes_reviewed=True)
    with engine.begin() as db:
        assert db.scalar(text("SELECT count(*) FROM publish_jobs")) == 0
        assert db.execute(text("SELECT platform FROM platform_connections")).scalars().all() == ["instagram"]
