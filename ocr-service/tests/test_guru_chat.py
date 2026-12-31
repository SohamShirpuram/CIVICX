from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_guru_health_reports_unconfigured_when_no_keys(monkeypatch):
    for key in ("LLM_API_KEY", "LLM_API_BASE_URL", "OPENAI_API_KEY", "GROQ_API_KEY", "GEMINI_API_KEY", "OLLAMA_BASE_URL"):
        monkeypatch.delenv(key, raising=False)
    res = client.get("/guru/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "UP"
    assert body["providerConfigured"] is False
    assert body["provider"] is None


def test_guru_chat_fails_closed_without_provider(monkeypatch):
    for key in ("LLM_API_KEY", "LLM_API_BASE_URL", "OPENAI_API_KEY", "GROQ_API_KEY", "GEMINI_API_KEY", "OLLAMA_BASE_URL"):
        monkeypatch.delenv(key, raising=False)
    res = client.post("/guru/chat", json={"message": "Garbage not collected in Vazirabad", "language": "English"})
    assert res.status_code == 503
    assert "LLM_PROVIDER_NOT_CONFIGURED" in res.json()["detail"]


def test_guru_chat_slot_filling_and_confirmation_with_mocked_llm(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")

    async def fake_call_llm(cfg, req):
        assert cfg["provider"] == "openai"
        if req.state == "CONFIRMING_DETAILS" and req.message.lower() == "yes":
            return {
                "reply": "Submitting your garbage complaint now.",
                "state": "SUBMITTING_REQUEST",
                "intent": "COMPLAINT",
                "collected": req.collected,
                "missing_fields": [],
                "ready_to_confirm": True,
                "confirmed_to_submit": True,
            }
        return {
            "reply": "Thank you. I have collected your complaint summary. Would you like me to register this complaint?",
            "state": "CONFIRMING_DETAILS",
            "intent": "COMPLAINT",
            "collected": {"categoryCode": "SOLID_WASTE", "locality": "Vazirabad", "landmark": "Main Market", "duration": "Three days"},
            "missing_fields": [],
            "ready_to_confirm": True,
            "confirmed_to_submit": False,
        }

    monkeypatch.setattr("app.guru_chat._call_llm", fake_call_llm)
    step1 = client.post("/guru/chat", json={"message": "Garbage not collected in Vazirabad near Main Market for 3 days"})
    assert step1.status_code == 200
    b1 = step1.json()
    assert b1["state"] == "CONFIRMING_DETAILS"
    assert b1["ready_to_confirm"] is True
    assert b1["confirmed_to_submit"] is False

    step2 = client.post("/guru/chat", json={"message": "Yes", "state": "CONFIRMING_DETAILS", "collected": b1["collected"]})
    assert step2.status_code == 200
    b2 = step2.json()
    assert b2["confirmed_to_submit"] is True
    assert b2["state"] == "SUBMITTING_REQUEST"
