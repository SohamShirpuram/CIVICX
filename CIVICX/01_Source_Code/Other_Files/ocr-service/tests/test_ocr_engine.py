import hashlib
import io
import os
import cv2
import fitz
import numpy as np
from PIL import Image
from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def _make_clear_image_bytes(fmt: str = "PNG", width: int = 900, height: int = 700) -> bytes:
    img = np.full((height, width, 3), 240, dtype=np.uint8)
    # Add crisp high-frequency edges/text-like rectangles away from borders
    for y in range(80, height - 80, 50):
        cv2.putText(img, f"JANA SEVA DOC LINE {y}", (90, y), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (20, 20, 20), 2)
    ok, buf = cv2.imencode(".jpg" if fmt == "JPEG" else ".png", img)
    assert ok
    return buf.tobytes()


def _make_pdf_bytes(text: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page(width=600, height=800)
    page.insert_text((72, 100), text, fontsize=12)
    return doc.tobytes()


def test_health_and_schemas():
    r = client.get("/ocr/health")
    assert r.status_code == 200
    assert r.json()["status"] == "UP"
    assert "pymupdf-pdf" in r.json()["engines"]

    s = client.get("/ocr/schemas")
    assert s.status_code == 200
    schemas = s.json()["schemas"]
    assert "BIRTH_CERTIFICATE" in schemas
    assert "FOOD_LICENCE" in schemas
    assert "BUILDING_PERMISSION" in schemas


def test_service_token_enforced_when_configured(monkeypatch):
    monkeypatch.setenv("OCR_SERVICE_TOKEN", "secret-ocr-token")
    r_no = client.get("/ocr/schemas")
    assert r_no.status_code == 401
    r_ok = client.get("/ocr/schemas", headers={"X-OCR-Service-Token": "secret-ocr-token"})
    assert r_ok.status_code == 200


def test_rejects_unsupported_mime_and_magic_mismatch():
    r = client.post("/ocr/analyze", files={"file": ("bad.exe", b"MZ1234", "application/octet-stream")})
    assert r.status_code == 415

    r2 = client.post("/ocr/analyze", files={"file": ("fake.pdf", b"NOTAPDF", "application/pdf")})
    assert r2.status_code == 400


def test_blurry_and_low_res_image_returns_resubmission_required():
    clear = _make_clear_image_bytes("PNG")
    arr = np.frombuffer(clear, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    blurry = cv2.GaussianBlur(bgr, (31, 31), 15)
    ok, buf = cv2.imencode(".png", blurry)
    assert ok

    r = client.post("/ocr/analyze", files={"file": ("blurry.png", buf.tobytes(), "image/png")}, data={"document_type": "BIRTH_CERTIFICATE"})
    assert r.status_code == 200
    body = r.json()
    assert body["quality"]["is_blurry"] is True
    assert body["outcome"] == "RESUBMISSION_REQUIRED"

    # Low resolution
    small = cv2.resize(bgr, (200, 150))
    ok2, buf2 = cv2.imencode(".png", small)
    assert ok2
    r2 = client.post("/ocr/analyze", files={"file": ("small.png", buf2.tobytes(), "image/png")})
    assert r2.status_code == 200
    assert r2.json()["quality"]["is_low_resolution"] is True
    assert r2.json()["outcome"] == "RESUBMISSION_REQUIRED"


def test_rotated_image_is_corrected():
    clear = _make_clear_image_bytes("JPEG")
    arr = np.frombuffer(clear, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    h, w = bgr.shape[:2]
    mat = cv2.getRotationMatrix2D((w // 2, h // 2), 8.0, 1.0)
    rotated = cv2.warpAffine(bgr, mat, (w, h), borderValue=(240, 240, 240))
    ok, buf = cv2.imencode(".jpg", rotated)
    assert ok

    r = client.post("/ocr/analyze", files={"file": ("rot.jpg", buf.tobytes(), "image/jpeg")})
    assert r.status_code == 200
    assert r.json()["quality"]["rotation_corrected"] is True


def test_pdf_extraction_english_validated():
    pdf = _make_pdf_bytes(
        "Nanded Municipal Corporation\n"
        "Birth Certificate\n"
        "Name: Aarav Kulkarni\n"
        "Date of Birth: 2015-06-15\n"
        "Registration No: NWMC-BC-2015-9981\n"
        "Place of Birth: Nanded\n"
    )
    r = client.post("/ocr/analyze", files={"file": ("birth.pdf", pdf, "application/pdf")}, data={"document_type": "BIRTH_CERTIFICATE"})
    assert r.status_code == 200
    body = r.json()
    assert body["engine_available"] is True
    assert body["document_type"] == "BIRTH_CERTIFICATE"
    assert body["extracted_fields"]["full_name"]["value"] == "Aarav Kulkarni"
    assert body["extracted_fields"]["date_of_birth"]["value"] == "2015-06-15"
    assert body["missing_fields"] == []
    assert body["outcome"] == "VALIDATED"
    assert body["authenticity"]["authenticity_verified"] is False


def test_pdf_missing_fields_and_expired_licence():
    # Missing registration_number -> RESUBMISSION_REQUIRED
    pdf_missing = _make_pdf_bytes("Birth Certificate\nName: Meera Patil\nDate of Birth: 2012-01-10\n")
    r = client.post("/ocr/analyze", files={"file": ("missing.pdf", pdf_missing, "application/pdf")}, data={"document_type": "BIRTH_CERTIFICATE"})
    assert r.status_code == 200
    assert "registration_number" in r.json()["missing_fields"]
    assert r.json()["outcome"] == "RESUBMISSION_REQUIRED"

    # Expired food licence -> RESUBMISSION_REQUIRED
    pdf_exp = _make_pdf_bytes(
        "Food Licence\nApplicant: Ramesh Joshi\nBusiness: Joshi Foods\nLicence No: FSSAI-112233\nExpiry Date: 2020-01-01\n"
    )
    r2 = client.post("/ocr/analyze", files={"file": ("food.pdf", pdf_exp, "application/pdf")}, data={"document_type": "FOOD_LICENCE"})
    assert r2.status_code == 200
    assert r2.json()["is_expired"] is True
    assert "DOCUMENT_EXPIRED" in r2.json()["validation_errors"]


def test_duplicate_detection_and_cross_document_consistency():
    pdf = _make_pdf_bytes("Birth Certificate\nName: Sita Deshmukh\nDate of Birth: 2010-03-20\nRegistration No: REG-7788\n")
    digest = hashlib.sha256(pdf).hexdigest()
    r = client.post(
        "/ocr/analyze",
        files={"file": ("dup.pdf", pdf, "application/pdf")},
        data={"document_type": "BIRTH_CERTIFICATE", "known_hashes": digest},
    )
    assert r.status_code == 200
    assert r.json()["is_duplicate_submission"] is True
    assert r.json()["outcome"] == "MANUAL_VERIFICATION_REQUIRED"

    c = client.post(
        "/ocr/consistency",
        json={
            "expected_applicant_name": "Sita Deshmukh",
            "documents": [
                {
                    "document_id": "doc-1",
                    "document_type": "BIRTH_CERTIFICATE",
                    "extracted_fields": {"full_name": {"value": "Sita Deshmukh", "confidence": 0.9, "valid_format": True}},
                    "sha256_digest": "aaa",
                },
                {
                    "document_id": "doc-2",
                    "document_type": "IDENTITY_PROOF",
                    "extracted_fields": {"full_name": {"value": "Rohan Deshmukh", "confidence": 0.9, "valid_format": True}},
                    "sha256_digest": "bbb",
                },
            ],
        },
    )
    assert c.status_code == 200
    assert c.json()["consistent"] is False
    assert "CROSS_DOCUMENT_NAME_MISMATCH" in c.json()["inconsistencies"]
    assert c.json()["outcome"] == "MANUAL_VERIFICATION_REQUIRED"
