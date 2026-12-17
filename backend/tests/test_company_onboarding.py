import base64
import io
import os
from urllib.parse import parse_qs, urlparse
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from PIL import Image

from app.onboarding import OnboardingDraft, Offering


def test_draft_defaults_are_empty_and_contract_is_strict():
    draft = OnboardingDraft()
    assert draft.model_dump(mode="json") == {
        "mode": None, "language": "en", "step": 0, "name": "", "description": "",
        "business_types": [], "tone": None, "formality": None, "offerings": [],
        "location_modes": [], "address": "", "service_area": "", "skipped": [],
        "not_applicable": [], "complete": False,
    }
    with pytest.raises(ValueError):
        OnboardingDraft.model_validate({"unrequested": True})


def test_offering_rejects_fake_or_oversized_photo():
    with pytest.raises(ValueError):
        Offering(id=str(uuid4()), kind="product", name="Item", photo="data:image/png;base64,ZmFrZQ==")
    with pytest.raises(ValueError):
        Offering(id=str(uuid4()), kind="product", name="Item", photo="data:image/png;base64," + "A" * 1_400_000)


def test_redesigned_draft_round_trips_and_validates_answers():
    offerings = [
        {"id": str(uuid4()), "kind": "product", "name": f"Item {index}", "description": "Details"}
        for index in range(100)
    ]
    draft = OnboardingDraft.model_validate({
        "name": "Example", "offerings": offerings,
        "layout": {"step": "media", "fields": {"mission": "Help customers"},
                   "scores": {"personality-risk": 7}, "palette": {"primary": "#123abc"}},
    })
    saved = draft.model_dump(mode="json")
    assert OnboardingDraft.model_validate(saved) == draft
    assert saved["layout"]["step"] == "media"
    assert saved["offerings"][-1]["description"] == "Details"
    saved["layout"]["scores"]["personality-risk"] = 11
    with pytest.raises(ValueError):
        OnboardingDraft.model_validate(saved)


@pytest.fixture
def onboarding_clients(monkeypatch):
    if not os.getenv("TEST_DATABASE_URL"):
        pytest.skip("requires the PostgreSQL 16 validation database")
    from app import main
    from app.database import get_db

    monkeypatch.setattr(main.settings, "cors_origins", "https://dev.marketing.goodmorning.mx")
    database_url = os.environ["TEST_DATABASE_URL"]
    monkeypatch.setenv("DATABASE_URL", database_url)
    monkeypatch.setenv("AUTH_JWT_SECRET", "candidate-only-signing-secret-with-32-bytes")
    monkeypatch.setenv("AUTH_COOKIE_DOMAIN", "dev.marketing.goodmorning.mx")
    monkeypatch.setenv("ADMIN_USERNAME", "candidate-staff")
    monkeypatch.setenv("ADMIN_PASSWORD", "candidate-only-staff-password")
    monkeypatch.setattr(main, "auth_service", None)
    pg_engine = create_engine(database_url)
    pg_sessions = sessionmaker(bind=pg_engine, autoflush=False, autocommit=False)
    previous_override = main.app.dependency_overrides.get(get_db)

    def override_db():
        session = pg_sessions()
        try:
            yield session
        finally:
            session.close()

    main.app.dependency_overrides[get_db] = override_db
    main.startup_database()
    origin = "https://dev.marketing.goodmorning.mx"
    password = "Candidate-only-account-password"

    def activate(email, name):
        with TestClient(main.app, base_url=origin, raise_server_exceptions=False) as staff:
            invite = staff.post("/admin/invitations", auth=("candidate-staff", "candidate-only-staff-password"),
                                json={"email": email, "brand_name": name, "role": "owner"})
        assert invite.status_code == 200, invite.text
        token = parse_qs(urlparse(invite.json()["invitation_url"]).fragment)["token"][0]
        client = TestClient(main.app, base_url=origin, raise_server_exceptions=False)
        activation = client.post("/auth/activate", headers={"Origin": origin}, json={
            "email": email, "name": "Synthetic", "password": password, "token": token,
            "consent": True, "terms_version": "synthetic-terms-v1", "privacy_version": "synthetic-privacy-v1",
        })
        assert activation.status_code == 200, activation.text
        return client

    first = activate(f"onboarding-{uuid4()}@example.test", "Org One")
    second = activate(f"onboarding-{uuid4()}@example.test", "Org Two")
    try:
        yield first, second, pg_engine, origin
    finally:
        first.close()
        second.close()
        if main.auth_service is not None:
            main.auth_service.engine.dispose()
            main.auth_service = None
        if previous_override is None:
            main.app.dependency_overrides.pop(get_db, None)
        else:
            main.app.dependency_overrides[get_db] = previous_override
        pg_engine.dispose()


def test_onboarding_tenant_isolation_stale_revision_and_completion_sync(onboarding_clients):
    first, second, pg_engine, origin = onboarding_clients
    empty = first.get("/workspace/onboarding")
    assert empty.status_code == 200
    assert empty.json()["revision"] == 0
    assert empty.json()["draft"]["name"] == ""
    payload = {"revision": 0, "draft": {
        "mode": "guided", "language": "en", "step": 4, "name": "Completed One",
        "description": "Company description", "business_types": ["service"], "tone": "friendly",
        "formality": 2, "offerings": [], "location_modes": ["online"], "address": "",
        "service_area": "", "skipped": [], "not_applicable": [], "complete": False,
    }}
    saved = first.put("/workspace/onboarding", headers={"Origin": origin}, json=payload)
    assert saved.status_code == 200, saved.text
    assert saved.json()["revision"] == 1
    assert first.get("/workspace/onboarding").json()["draft"] == saved.json()["draft"]
    assert second.get("/workspace/onboarding").json()["revision"] == 0
    latest = second.get("/workspace/brand-brief")
    seed = second.put("/workspace/brand-brief", headers={"Origin": origin, "If-Match": latest.headers["ETag"]}, json={
        "brand_name": "Returning Company", "description": "Stored description",
        "audience": "Stored audience", "voice_tone": "Existing voice", "primary_goal": "Stored goal",
    })
    assert seed.status_code == 200, seed.text
    returning = second.get("/workspace/onboarding").json()
    assert returning["revision"] == 0
    assert returning["draft"]["name"] == "Returning Company"
    assert returning["draft"]["description"] == "Stored description"
    assert returning["primary_brand"]["voice_tone"] == "Existing voice"
    stale = first.put("/workspace/onboarding", headers={"Origin": origin}, json=payload)
    assert stale.status_code == 412

    brief = first.get("/workspace/brand-brief")
    brief = first.put("/workspace/brand-brief", headers={"Origin": origin, "If-Match": brief.headers["ETag"]}, json={
        "brand_name": "Existing brief", "description": "Original summary",
        "audience": "keep-audience", "voice_tone": "Legacy tone", "primary_goal": "keep-goal",
    })
    assert brief.status_code == 200, brief.text
    org_id = first.get("/auth/session/me").json()["organization_id"]
    with pg_engine.begin() as connection:
        connection.execute(text("UPDATE brands SET website='keep.example', industry='keep-industry' WHERE tenant_id=:org AND is_primary=true"), {"org": org_id})

    complete = {**payload["draft"], "complete": True}
    completion = first.put("/workspace/onboarding", headers={"Origin": origin}, json={"revision": 1, "draft": complete})
    assert completion.status_code == 200, completion.text
    with pg_engine.connect() as connection:
        row = connection.execute(text("SELECT b.name,b.summary,b.tone,b.website,b.industry,b.audience,b.goal,o.name AS org_name FROM brands b JOIN gm_auth_organizations o ON o.id=b.tenant_id WHERE b.tenant_id=:org AND b.is_primary=true"), {"org": org_id}).mappings().one()
    assert dict(row) == {"name": "Completed One", "summary": "Company description", "tone": "friendly",
                         "website": "keep.example", "industry": "keep-industry", "audience": "keep-audience",
                         "goal": "keep-goal", "org_name": "Completed One"}


def test_workspace_offerings_list_and_lookup_reuse_onboarding_draft(onboarding_clients):
    first, second, _, origin = onboarding_clients
    assert first.get("/workspace/offerings").json() == {"offerings": []}

    draft = first.get("/workspace/onboarding").json()["draft"]
    product_id, service_id = str(uuid4()), str(uuid4())
    image = io.BytesIO()
    Image.new("RGB", (1, 1), color="red").save(image, format="PNG")
    photo = "data:image/png;base64," + base64.b64encode(image.getvalue()).decode("ascii")
    draft["offerings"] = [
        {"id": product_id, "kind": "product", "name": "Coffee beans", "photo": photo},
        {"id": service_id, "kind": "service", "name": "Roasting", "photo": None},
    ]
    saved = first.put("/workspace/onboarding", headers={"Origin": origin}, json={"revision": 0, "draft": draft})
    assert saved.status_code == 200, saved.text

    listed = first.get("/workspace/offerings")
    assert listed.status_code == 200
    assert listed.json() == {"offerings": [
        {"id": product_id, "kind": "product", "name": "Coffee beans"},
        {"id": service_id, "kind": "service", "name": "Roasting"},
    ]}
    assert listed.headers["Cache-Control"] == "private, no-store"
    for offering_id, expected in ((product_id, "Coffee beans"), (service_id, "Roasting")):
        found = first.get(f"/workspace/offerings/{offering_id}")
        assert found.status_code == 200
        assert found.json()["offering"]["name"] == expected
    assert "photo" not in listed.json()["offerings"][0]
    assert first.get(f"/workspace/offerings/{product_id}").json()["offering"]["photo"] == photo

    assert second.get("/workspace/offerings").json() == {"offerings": []}
    assert second.get(f"/workspace/offerings/{product_id}").status_code == 404

    draft["offerings"][0]["name"] = "Single origin coffee"
    renamed = first.put("/workspace/onboarding", headers={"Origin": origin}, json={"revision": 1, "draft": draft})
    assert renamed.status_code == 200, renamed.text
    reopened = first.get("/workspace/onboarding").json()["draft"]
    assert reopened["offerings"][0]["id"] == product_id
    current = first.get("/workspace/offerings").json()["offerings"]
    assert [item for item in current if item["id"] == product_id] == [
        {"id": product_id, "kind": "product", "name": "Single origin coffee"}
    ]
    assert first.get(f"/workspace/offerings/{product_id}").json()["offering"]["name"] == "Single origin coffee"


def test_staff_controls_independent_caps_and_chat_enforces_them(onboarding_clients, monkeypatch):
    from app import main, onboarding_assistant as assistant
    from app.onboarding_usage import ObservedUsage

    first, second, _, origin = onboarding_clients
    owner = first.get("/auth/session/me").json()
    other_owner = second.get("/auth/session/me").json()
    url = f'/admin/workspaces/{owner["organization_id"]}/ai-usage'
    other_url = f'/admin/workspaces/{other_owner["organization_id"]}/ai-usage'
    credentials = ("candidate-staff", "candidate-only-staff-password")
    headers = {"Origin": origin}
    calls = []

    def fake_assistant(_context, _message, _previous_question, *, on_completion):
        model = "test/model:free"
        calls.append(model)
        on_completion(ObservedUsage(f"gen-{len(calls)}", model))
        reply = dict.fromkeys(assistant.FIELD_SECTIONS)
        reply.update(reply="Saved", name="Fixture company", offerings=[], section_states=[])
        return assistant.AssistantReply.model_validate(reply), model

    monkeypatch.setattr(assistant, "ask_assistant", fake_assistant)
    assert first.put(url, json={"monthly_generation_cap": 99}).status_code == 401
    with TestClient(main.app, base_url=origin, raise_server_exceptions=False) as staff:
        initial = staff.get(url, auth=credentials)
        assert initial.status_code == 200, initial.text
        assert initial.json()["monthly_generation_cap"] is None
        assert initial.json()["used_generations"] == 0
        for invalid in (-1, True, "1", 2_147_483_648):
            assert staff.put(url, auth=credentials, json={"monthly_generation_cap": invalid}).status_code == 422
        capped = staff.put(url, auth=credentials, json={"monthly_generation_cap": 1})
        assert capped.status_code == 200, capped.text
        assert capped.json()["monthly_generation_cap"] == 1

        for client in (first, second):
            draft = client.get("/workspace/onboarding").json()["draft"]
            draft["mode"] = "chat"
            enabled = client.put("/workspace/onboarding", headers=headers, json={"revision": 0, "draft": draft})
            assert enabled.status_code == 200, enabled.text

        chat_path = "/workspace/onboarding/chat"
        updated = first.post(chat_path, headers=headers, json={"revision": 1, "message": "Hello"})
        assert updated.status_code == 200, updated.text
        limited = first.post(chat_path, headers=headers, json={"revision": 2, "message": "Hello again"})
        assert limited.status_code == 429, limited.text
        assert len(calls) == 1
        assert staff.get(url, auth=credentials).json()["used_generations"] == 1

        raised = staff.put(url, auth=credentials, json={"monthly_generation_cap": 2})
        assert raised.status_code == 200, raised.text
        assert raised.json()["used_generations"] == 1
        resumed = first.post(chat_path, headers=headers, json={"revision": 2, "message": "Hello again"})
        assert resumed.status_code == 200, resumed.text
        assert staff.get(url, auth=credentials).json()["used_generations"] == 2

        other = second.post(chat_path, headers=headers, json={"revision": 1, "message": "Hola"})
        assert other.status_code == 200, other.text
        assert len(calls) == 3
        other_usage = staff.get(other_url, auth=credentials).json()
        assert other_usage["monthly_generation_cap"] is None
        assert other_usage["used_generations"] == 1

        draft = resumed.json()["draft"]
        draft.update(mode="guided", name="Manual name")
        edited = first.put("/workspace/onboarding", headers=headers, json={"revision": 3, "draft": draft})
        assert edited.status_code == 200, edited.text
        assert edited.json()["draft"]["name"] == "Manual name"
        uncapped = staff.put(url, auth=credentials, json={"monthly_generation_cap": None})
        assert uncapped.status_code == 200, uncapped.text
        assert uncapped.json()["monthly_generation_cap"] is None
        assert uncapped.json()["used_generations"] == 2
