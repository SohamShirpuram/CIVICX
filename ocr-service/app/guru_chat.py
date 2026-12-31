import json
import os
import re
from typing import Any, Dict, List, Literal, Optional
import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/guru", tags=["guru-chat"])

ConversationState = Literal[
    "GREETING",
    "IDENTIFYING_INTENT",
    "COLLECTING_INFORMATION",
    "ASKING_CLARIFICATION",
    "VALIDATING_INFORMATION",
    "CONFIRMING_DETAILS",
    "SUBMITTING_REQUEST",
    "REQUEST_SUBMITTED",
    "ERROR",
    "GENERAL_ASSISTANCE",
]


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(..., max_length=4000)


class GuruChatRequest(BaseModel):
    session_id: Optional[str] = None
    message: str = Field(..., min_length=1, max_length=4000)
    language: str = "English"
    state: ConversationState = "GREETING"
    intent: Optional[str] = None
    history: List[ChatTurn] = Field(default_factory=list)
    collected: Dict[str, Any] = Field(default_factory=dict)
    categories: List[Dict[str, Any]] = Field(default_factory=list)
    wards: List[Dict[str, Any]] = Field(default_factory=list)
    service_types: List[Dict[str, Any]] = Field(default_factory=list)


class GuruChatResponse(BaseModel):
    reply: str
    state: ConversationState
    intent: str
    collected: Dict[str, Any] = Field(default_factory=dict)
    missing_fields: List[str] = Field(default_factory=list)
    ready_to_confirm: bool = False
    confirmed_to_submit: bool = False
    provider: str
    model: str


def resolve_llm_config() -> Optional[Dict[str, str]]:
    """Resolve provider-independent LLM configuration strictly from environment variables."""
    generic_key = os.environ.get("LLM_API_KEY", "").strip()
    generic_url = os.environ.get("LLM_API_BASE_URL", "").strip().rstrip("/")
    generic_model = os.environ.get("LLM_MODEL", "").strip()
    if generic_key and generic_url:
        return {
            "provider": "openai_compatible",
            "base_url": generic_url,
            "api_key": generic_key,
            "model": generic_model or "gpt-4o-mini",
        }

    openai_key = os.environ.get("OPENAI_API_KEY", "").strip()
    if openai_key:
        return {
            "provider": "openai",
            "base_url": os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").strip().rstrip("/"),
            "api_key": openai_key,
            "model": os.environ.get("OPENAI_MODEL", "gpt-4o-mini").strip(),
        }

    groq_key = os.environ.get("GROQ_API_KEY", "").strip()
    if groq_key:
        return {
            "provider": "groq",
            "base_url": "https://api.groq.com/openai/v1",
            "api_key": groq_key,
            "model": os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile").strip(),
        }

    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if gemini_key:
        return {
            "provider": "gemini",
            "base_url": "https://generativelanguage.googleapis.com/v1beta",
            "api_key": gemini_key,
            "model": os.environ.get("GEMINI_MODEL", "gemini-2.0-flash").strip(),
        }

    ollama_url = os.environ.get("OLLAMA_BASE_URL", "").strip().rstrip("/")
    if ollama_url:
        return {
            "provider": "ollama",
            "base_url": ollama_url,
            "api_key": "",
            "model": os.environ.get("OLLAMA_MODEL", "llama3.2").strip(),
        }

    return None


def _build_system_prompt(req: GuruChatRequest) -> str:
    cats = ", ".join(f"{c.get('code', '')}:{c.get('name', '')}" for c in req.categories[:25]) or "Use citizen description"
    wards = ", ".join(f"{w.get('code', '')}:{w.get('name', '')}" for w in req.wards[:20]) or "Ask locality/area"
    svcs = ", ".join(
        f"{s.get('code', '')}:{s.get('nameEn', s.get('name', ''))} (docs: {s.get('requiredDocumentTypes', '[]')})"
        for s in req.service_types[:10]
    ) or "BIRTH_CERTIFICATE, DEATH_CERTIFICATE, BUILDING_PERMISSION, FOOD_LICENCE, LICENCE_RENEWAL"

    return (
        "You are GURU AI, a polite, helpful municipal helpdesk assistant for Nanded-Waghala Municipal Corporation (JANA SEVA).\n"
        f"Respond strictly in the citizen's selected language: {req.language} (English, Hindi, or Marathi).\n"
        "Your job:\n"
        "1. Understand whether the citizen wants to report a municipal COMPLAINT, apply for a municipal APPLICATION, or needs GENERAL_ASSISTANCE.\n"
        "2. For COMPLAINT: collect category (from catalog if possible), description/problem details, locality/area, nearest landmark, duration/urgency. Ask ONE concise question at a time. Never repeat already-collected details.\n"
        "3. For APPLICATION (Birth certificate, Death certificate, Building permission, Food licence, Licence renewal): explain the process and required documents from the catalog below, and collect applicant name, locality/ward, and key details one question at a time.\n"
        "4. When sufficient information is collected, set state='CONFIRMING_DETAILS', ready_to_confirm=true, summarize the collected details clearly, and ask the citizen to confirm submission.\n"
        "5. ONLY if state was 'CONFIRMING_DETAILS' and the citizen explicitly confirms (e.g. yes/confirm/submit/हाँ/होय), set confirmed_to_submit=true and state='SUBMITTING_REQUEST'.\n"
        "6. If the citizen cancels or changes topic, update state/intent accordingly. Never invent reference numbers or claim submission succeeded.\n"
        f"Current state: {req.state}\n"
        f"Already collected: {json.dumps(req.collected, ensure_ascii=False)}\n"
        f"Categories: {cats}\n"
        f"Wards: {wards}\n"
        f"Application Service Types: {svcs}\n"
        "Return ONLY valid JSON with keys: "
        '{"reply": string, "state": string, "intent": "COMPLAINT"|"APPLICATION"|"GENERAL_ASSISTANCE"|"CANCEL", '
        '"collected": object, "missing_fields": string[], "ready_to_confirm": boolean, "confirmed_to_submit": boolean}'
    )


def _extract_json_object(raw_text: str) -> Dict[str, Any]:
    cleaned = raw_text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.DOTALL)
    if fence:
        cleaned = fence.group(1)
    else:
        brace_start = cleaned.find("{")
        brace_end = cleaned.rfind("}")
        if brace_start != -1 and brace_end > brace_start:
            cleaned = cleaned[brace_start : brace_end + 1]
    return json.loads(cleaned)


async def _call_llm(cfg: Dict[str, str], req: GuruChatRequest) -> Dict[str, Any]:
    system_prompt = _build_system_prompt(req)
    messages = [{"role": "system", "content": system_prompt}]
    for turn in req.history[-10:]:
        messages.append({"role": turn.role, "content": turn.text})
    messages.append({"role": "user", "content": req.message})

    timeout = httpx.Timeout(30.0, connect=8.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        provider = cfg["provider"]
        if provider in ("openai", "groq", "openai_compatible"):
            resp = await client.post(
                f"{cfg['base_url']}/chat/completions",
                headers={"Authorization": f"Bearer {cfg['api_key']}", "Content-Type": "application/json"},
                json={"model": cfg["model"], "messages": messages, "temperature": 0.2},
            )
            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"]
            return _extract_json_object(content)

        if provider == "gemini":
            contents = [{"role": "user" if m["role"] == "user" else "model", "parts": [{"text": m["content"]}]} for m in messages if m["role"] != "system"]
            resp = await client.post(
                f"{cfg['base_url']}/models/{cfg['model']}:generateContent",
                params={"key": cfg["api_key"]},
                json={
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": contents,
                    "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
                },
            )
            resp.raise_for_status()
            content = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
            return _extract_json_object(content)

        if provider == "ollama":
            resp = await client.post(
                f"{cfg['base_url']}/api/chat",
                json={"model": cfg["model"], "messages": messages, "stream": False, "format": "json"},
            )
            resp.raise_for_status()
            content = resp.json()["message"]["content"]
            return _extract_json_object(content)

    raise HTTPException(status_code=503, detail="Unsupported LLM provider")


@router.get("/health")
def guru_health():
    cfg = resolve_llm_config()
    return {
        "status": "UP",
        "providerConfigured": cfg is not None,
        "provider": cfg["provider"] if cfg else None,
        "model": cfg["model"] if cfg else None,
    }


@router.post("/chat", response_model=GuruChatResponse)
async def guru_chat(req: GuruChatRequest):
    cfg = resolve_llm_config()
    if cfg is None:
        raise HTTPException(
            status_code=503,
            detail="LLM_PROVIDER_NOT_CONFIGURED: No conversational AI provider key is configured.",
        )
    try:
        parsed = await _call_llm(cfg, req)
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=502, detail=f"LLM provider error ({exc.response.status_code})") from exc
    except (httpx.RequestError, ValueError, KeyError) as exc:
        raise HTTPException(status_code=502, detail=f"Invalid or unreachable LLM response: {exc}") from exc

    merged_collected = {**req.collected, **(parsed.get("collected") or {})}
    return GuruChatResponse(
        reply=str(parsed.get("reply") or "Could you please provide more details?"),
        state=parsed.get("state") or "COLLECTING_INFORMATION",
        intent=str(parsed.get("intent") or req.intent or "COMPLAINT"),
        collected=merged_collected,
        missing_fields=[str(x) for x in (parsed.get("missing_fields") or [])],
        ready_to_confirm=bool(parsed.get("ready_to_confirm", False)),
        confirmed_to_submit=bool(parsed.get("confirmed_to_submit", False)) and req.state == "CONFIRMING_DETAILS",
        provider=cfg["provider"],
        model=cfg["model"],
    )
