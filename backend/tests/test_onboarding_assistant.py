"""Fixture-only coverage for structured onboarding assistant exchanges."""
import base64
import io
import json
from contextlib import nullcontext
from decimal import Decimal
from types import SimpleNamespace

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from PIL import Image

from app import onboarding_assistant as assistant
from app.onboarding import OnboardingDraft


class FakeOpenRouterResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *_args):
        self.close()


def reply_payload(*, reply, name=None, description=None, business_types=None, tone=None,
                  formality=None, offerings=None, location_modes=None, address=None,
                  service_area=None, section_states=None):
    return {
        "reply": reply,
        "name": name,
        "description": description,
        "business_types": business_types,
        "tone": tone,
        "formality": formality,
        "offerings": offerings or [],
        "location_modes": location_modes,
        "address": address,
        "service_area": service_area,
        "section_states": section_states or [],
    }


def install_openrouter_fixture(monkeypatch, response_payload, captured=None, *, finish_reason="stop", usage=None):
    response = {
        "id": "gen-fixture",
        "model": assistant.DEFAULT_MODEL,
        "choices": [{"finish_reason": finish_reason, "message": {"content": json.dumps(response_payload, ensure_ascii=False)}}],
        "usage": usage,
    }

    def fake_urlopen(request, timeout):
        if captured is not None:
            captured.append({
                "url": request.full_url,
                "body": json.loads(request.data),
                "authorization": request.get_header("Authorization"),
                "timeout": timeout,
            })
        return FakeOpenRouterResponse(json.dumps(response, ensure_ascii=False).encode())

    monkeypatch.setattr(assistant, "urlopen", fake_urlopen)


@pytest.mark.parametrize("language", ["en", "es"])
def test_structured_extraction_and_explicit_correction(language, monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "synthetic-test-key")
    draft = OnboardingDraft(mode="chat", language=language, step=0)
    description = "A neighborhood bakery." if language == "en" else "Una panadería de barrio."
    message = (
        "Luna Bakery is a neighborhood bakery. We sell pastries and offer baking classes."
        if language == "en" else
        "Luna Bakery es una panadería de barrio. Vendemos repostería y damos clases de panadería."
    )
    extracted = reply_payload(
        reply="Got it, a bakery that sells pastries." if language == "en" else "Entendido, una panadería que vende repostería.",
        name="Luna Bakery", business_types=["product", "service"], description=description,
    )
    captured = []
    install_openrouter_fixture(monkeypatch, extracted, captured)
    model_reply, model = assistant.ask_assistant(assistant.draft_context(draft, None), message)
    updated = assistant.apply_reply(draft, model_reply)
    assert model == assistant.DEFAULT_MODEL
    assert updated.name == "Luna Bakery"
    assert updated.description == description
    assert updated.business_types == ["product", "service"]
    assert captured[0]["body"]["response_format"]["type"] == "json_schema"
    assert captured[0]["body"]["response_format"]["json_schema"]["strict"] is True
    assert captured[0]["body"]["provider"] == {"require_parameters": True, "max_price": {"prompt": 0, "completion": 0}}
    assert captured[0]["authorization"] == "Bearer synthetic-test-key"

    item_id = "aab07f80-929b-4973-9d62-02b3efee7320"
    correction_draft = OnboardingDraft(mode="chat", language=language, step=2, offerings=[{
        "id": item_id, "kind": "product", "name": "Cupcake", "photo": None,
    }])
    correction = reply_payload(
        reply="I corrected the existing item." if language == "en" else "Corregí el artículo existente.",
        offerings=[{"id": item_id, "kind": "service", "name": "Custom cake order"}],
    )
    install_openrouter_fixture(monkeypatch, correction)
    correction_message = (
        "Change cupcake to custom cake order service." if language == "en"
        else "Cambia el producto cupcake por el servicio de pedidos de pasteles personalizados."
    )
    corrected, _ = assistant.ask_assistant(assistant.draft_context(correction_draft, None), correction_message)
    updated = assistant.apply_reply(correction_draft, corrected)
    assert len(updated.offerings) == 1
    assert updated.offerings[0].id == item_id
    assert updated.offerings[0].kind == "service"
    assert updated.offerings[0].name == "Custom cake order"


@pytest.mark.parametrize("language", ["en", "es"])
def test_ambiguous_input_keeps_answers_unchanged_and_asks_one_question(language, monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "synthetic-test-key")
    draft = OnboardingDraft(mode="chat", language=language, step=0, name="Luna Bakery", description="Pastries")
    question = "Which part of the business would you like to clarify?" if language == "en" else "¿Qué parte del negocio quieres aclarar?"
    install_openrouter_fixture(monkeypatch, reply_payload(reply=question))
    message = "Maybe the old thing but not the other one." if language == "en" else "Quizás lo de antes, pero no lo otro."
    model_reply, _ = assistant.ask_assistant(assistant.draft_context(draft, None), message)
    updated = assistant.apply_reply(draft, model_reply)
    assert model_reply.reply == question
    assert updated == draft


@pytest.mark.parametrize("language", ["en", "es"])
def test_explicit_skip_marks_section_instead_of_inventing_answers(language, monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "synthetic-test-key")
    draft = OnboardingDraft(mode="chat", language=language, step=2)
    acknowledgement = "I’ll skip products and services for now." if language == "en" else "Omitiré productos y servicios por ahora."
    install_openrouter_fixture(monkeypatch, reply_payload(
        reply=acknowledgement,
        section_states=[{"section": "offerings", "state": "skipped"}],
    ))
    model_reply, _ = assistant.ask_assistant(assistant.draft_context(draft, None),
                                             "Skip products and services for now." if language == "en" else "Omitamos productos y servicios por ahora.")
    updated = assistant.apply_reply(draft, model_reply)
    assert updated.skipped == ["offerings"]
    assert updated.offerings == []


def test_request_never_sends_saved_offering_photo_to_openrouter(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "synthetic-test-key")
    image = Image.new("RGB", (2, 2), "red")
    data = io.BytesIO()
    image.save(data, format="PNG")
    photo = "data:image/png;base64," + base64.b64encode(data.getvalue()).decode()
    draft = OnboardingDraft(mode="chat", language="en", step=2, offerings=[{
        "id": "aab07f80-929b-4973-9d62-02b3efee7320", "kind": "product", "name": "Cake", "photo": photo,
    }])
    captured = []
    install_openrouter_fixture(monkeypatch, reply_payload(reply="Tell me about the cake."), captured)
    assistant.ask_assistant(assistant.draft_context(draft, None), "Tell me about cake.")
    serialized = json.dumps(captured[0]["body"])
    assert photo not in serialized
    assert "data:image/png" not in serialized
    sent_context = json.loads(captured[0]["body"]["messages"][1]["content"])["draft"]
    assert "photo" not in sent_context["offerings"][0]


def test_missing_key_and_paid_model_config_fail_before_network(monkeypatch):
    def unexpected_network(*_args, **_kwargs):
        pytest.fail("No request should be sent without allowed credentials/configuration")

    monkeypatch.setattr(assistant, "urlopen", unexpected_network)
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    monkeypatch.delenv("OPENROUTER_MODEL", raising=False)
    with pytest.raises(HTTPException) as missing:
        assistant.ask_assistant({}, "hello")
    assert missing.value.status_code == 503

    monkeypatch.setenv("OPENROUTER_API_KEY", "synthetic-test-key")
    monkeypatch.setenv("OPENROUTER_MODEL", "baidu/ernie-5.5-flash-preview")
    with pytest.raises(HTTPException) as paid:
        assistant.ask_assistant({}, "hello")
    assert paid.value.status_code == 503


def test_real_chat_route_returns_stale_revision_when_save_loses_cas(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "synthetic-test-key")
    draft = OnboardingDraft(mode="chat", language="en", step=0)
    install_openrouter_fixture(
        monkeypatch, reply_payload(reply="What is your company called?", name="Luna"),
        usage={"prompt_tokens": 123, "completion_tokens": 15, "prompt_tokens_details": {"cached_tokens": 20}, "cost": 0.00000001},
    )
    recorded = []
    monkeypatch.setattr(assistant, "record_usage", lambda *args: recorded.append(args))
    monkeypatch.setattr(assistant, "generation_slot", lambda _org: nullcontext())
    monkeypatch.setattr(assistant, "read_draft", lambda _org: {"revision": 4, "draft": draft.model_dump(mode="json"), "primary_brand": None})
    saved = []

    def stale_save(org, revision, updated):
        assert len(recorded) == 1
        saved.append((org, revision, updated))
        raise HTTPException(status_code=412, detail="The onboarding draft changed. Reload before saving.")

    monkeypatch.setattr(assistant, "save_draft", stale_save)
    identity = SimpleNamespace(
        organization_id="synthetic-org", user_id="synthetic-owner",
        roles=["owner"], permissions=["workspace:read", "marketing:write"],
    )
    app = FastAPI()
    app.include_router(assistant.router(lambda: identity))
    with TestClient(app) as client:
        response = client.post("/workspace/onboarding/chat", json={"revision": 4, "message": "My company is Luna."})
    assert response.status_code == 412
    assert len(saved) == 1
    assert saved[0][0:2] == ("synthetic-org", 4)
    assert saved[0][2].name == "Luna"

    assert recorded == [(
        "synthetic-org", "synthetic-owner",
        assistant.ObservedUsage("gen-fixture", assistant.DEFAULT_MODEL, 123, 15, 20, Decimal("0.00000001")),
    )]


def test_incomplete_provider_reply_is_metered_without_fabricating_missing_usage(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "synthetic-test-key")
    install_openrouter_fixture(monkeypatch, reply_payload(reply="Truncated"), finish_reason="length",
                               usage={"prompt_tokens": 12, "cost": 0})
    recorded = []
    with pytest.raises(HTTPException) as error:
        assistant.ask_assistant({}, "Example message", on_completion=recorded.append)
    assert error.value.status_code == 503
    assert recorded == [assistant.ObservedUsage(
        "gen-fixture", assistant.DEFAULT_MODEL, input_tokens=12, provider_cost=Decimal("0"),
    )]
