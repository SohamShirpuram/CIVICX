import hmac
import os
from typing import Optional, Set
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from .engines import MultiEngineOcr
from .guru_chat import router as guru_chat_router
from .intelligence import analyze_document, check_consistency, load_schemas
from .models import ConsistencyRequest, ConsistencyResponse, OcrAnalyzeResponse

MAX_FILE_BYTES = 5 * 1024 * 1024
ALLOWED_MIME_TYPES = {"application/pdf", "image/jpeg", "image/png"}

app = FastAPI(title="JANA SEVA Independent OCR & Document Intelligence Engine", version="1.0.0")
app.include_router(guru_chat_router)
_ocr_engine = MultiEngineOcr()


def verify_service_token(x_ocr_service_token: Optional[str] = Header(default=None)) -> None:
    expected = os.environ.get("OCR_SERVICE_TOKEN", "").strip()
    if not expected:
        return
    if not x_ocr_service_token or not hmac.compare_digest(x_ocr_service_token.encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Invalid OCR service token")


def _validate_magic_bytes(mime_type: str, data: bytes) -> None:
    if mime_type == "application/pdf" and not data.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="File signature does not match PDF")
    if mime_type == "image/jpeg" and not data.startswith(b"\xff\xd8\xff"):
        raise HTTPException(status_code=400, detail="File signature does not match JPEG")
    if mime_type == "image/png" and not data.startswith(b"\x89PNG\r\n\x1a\n"):
        raise HTTPException(status_code=400, detail="File signature does not match PNG")


@app.get("/ocr/health")
def health():
    return {
        "status": "UP",
        "engines": _ocr_engine.available_engines(),
    }


@app.get("/ocr/schemas", dependencies=[Depends(verify_service_token)])
def get_schemas():
    return {"schemas": load_schemas()}


@app.post("/ocr/analyze", response_model=OcrAnalyzeResponse, dependencies=[Depends(verify_service_token)])
async def analyze_endpoint(
    file: UploadFile = File(...),
    document_type: Optional[str] = Form(default=None),
    known_hashes: Optional[str] = Form(default=None),
):
    mime = (file.content_type or "").lower()
    if mime not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=415, detail="Unsupported file type; allowed: PDF, JPG, JPEG, PNG")
    data = await file.read()
    if not data or len(data) > MAX_FILE_BYTES:
        raise HTTPException(status_code=400, detail="File size must be between 1 byte and 5 MB")
    _validate_magic_bytes(mime, data)

    hashes: Set[str] = set()
    if known_hashes:
        hashes = {h.strip() for h in known_hashes.split(",") if h.strip()}

    try:
        return analyze_document(
            file_bytes=data,
            filename=file.filename or "upload.bin",
            mime_type=mime,
            declared_document_type=document_type,
            ocr_engine=_ocr_engine,
            known_hashes=hashes,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/ocr/consistency", response_model=ConsistencyResponse, dependencies=[Depends(verify_service_token)])
def consistency_endpoint(payload: ConsistencyRequest):
    return check_consistency(payload)
