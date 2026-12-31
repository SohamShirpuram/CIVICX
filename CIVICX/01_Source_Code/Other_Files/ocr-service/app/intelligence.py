from datetime import datetime, date
import hashlib
import io
import json
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Set, Tuple
import cv2
import numpy as np
from PIL import Image

from .engines import MultiEngineOcr, detect_script_language, extract_pdf_pages
from .models import (
    AuthenticityReport,
    ConsistencyRequest,
    ConsistencyResponse,
    ExtractedField,
    OcrAnalyzeResponse,
)
from .quality import preprocess_and_assess_quality


SCHEMA_PATH = Path(__file__).resolve().parent.parent / "schemas" / "document_schemas.json"


def load_schemas(path: Path = SCHEMA_PATH) -> Dict[str, Any]:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh).get("schemas", {})


def compute_dhash(gray: np.ndarray, hash_size: int = 8) -> str:
    resized = cv2.resize(gray, (hash_size + 1, hash_size))
    diff = resized[:, 1:] > resized[:, :-1]
    bits = "".join("1" if b else "0" for b in diff.flatten())
    return f"{int(bits, 2):016x}"


def hamming_distance_hex(h1: str, h2: str) -> int:
    if not h1 or not h2 or len(h1) != len(h2):
        return 64
    return bin(int(h1, 16) ^ int(h2, 16)).count("1")


def _parse_date(val: str) -> Optional[date]:
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y"):
        try:
            return datetime.strptime(val.strip(), fmt).date()
        except ValueError:
            continue
    return None


def _analyze_authenticity(image_bgr: np.ndarray, requires_photo: bool, raw_text: str) -> AuthenticityReport:
    # Error-Level Analysis (ELA): re-encode at quality 90 and measure max/mean residual anomaly
    ela_score = 0.0
    indicators: List[str] = []
    try:
        rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)
        pil_img = Image.fromarray(rgb)
        buf = io.BytesIO()
        pil_img.save(buf, format="JPEG", quality=90)
        buf.seek(0)
        recompressed = np.array(Image.open(buf).convert("RGB"), dtype=np.float32)
        diff = np.abs(rgb.astype(np.float32) - recompressed)
        # Localized high-variance splice indicator vs overall mean
        mean_diff = float(np.mean(diff))
        p99_diff = float(np.percentile(diff, 99.5))
        ratio = (p99_diff - mean_diff) / 255.0
        ela_score = min(1.0, max(0.0, round(ratio * 2.2, 3)))
    except Exception:
        ela_score = 0.0

    suspicious = ela_score >= 0.42
    if suspicious:
        indicators.append("ELA_LOCALIZED_MANIPULATION_INDICATOR")

    photo_detected: Optional[bool] = None
    if requires_photo:
        gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
        if hasattr(cv2, "CascadeClassifier") and hasattr(cv2, "data"):
            cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
            cascade = cv2.CascadeClassifier(cascade_path)
            faces = cascade.detectMultiScale(gray, scaleFactor=1.15, minNeighbors=4, minSize=(36, 36))
            photo_detected = len(faces) > 0
        else:
            # Portrait-box contour + local texture fallback when objdetect Haar cascade is unavailable
            edges = cv2.Canny(gray, 50, 150)
            contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            h_img, w_img = gray.shape[:2]
            min_area = 0.015 * h_img * w_img
            max_area = 0.35 * h_img * w_img
            photo_detected = False
            for cnt in contours:
                x, y, cw, ch = cv2.boundingRect(cnt)
                area = cw * ch
                aspect = cw / max(1.0, float(ch))
                if min_area <= area <= max_area and 0.65 <= aspect <= 1.35:
                    roi = image_bgr[y : y + ch, x : x + cw]
                    if float(np.std(roi)) > 18.0:
                        photo_detected = True
                        break
        if not photo_detected:
            indicators.append("EXPECTED_DOCUMENT_PHOTO_NOT_DETECTED")

    layout_inconsistent = len(raw_text.strip()) > 0 and len(raw_text.strip()) < 18
    if layout_inconsistent:
        indicators.append("INSUFFICIENT_OR_INCONSISTENT_LAYOUT_TEXT")

    requires_official = suspicious or (requires_photo and photo_detected is False) or layout_inconsistent
    return AuthenticityReport(
        authenticity_verified=False,  # Always false: OCR/ELA cannot prove legal genuineness
        photo_expected=requires_photo,
        photo_detected=photo_detected,
        ela_anomaly_score=ela_score,
        suspicious_alteration_detected=suspicious,
        layout_inconsistent=layout_inconsistent,
        requires_official_verification=requires_official,
        indicators=indicators,
    )


def classify_document(text: str, schemas: Dict[str, Any], declared_type: Optional[str]) -> Tuple[str, float]:
    lower = (text or "").lower()
    best_type = declared_type if declared_type in schemas else "IDENTITY_PROOF"
    best_hits = 0
    for doc_type, cfg in schemas.items():
        kws = cfg.get("keywords", [])
        hits = sum(1 for kw in kws if kw.lower() in lower)
        if hits > best_hits:
            best_hits = hits
            best_type = doc_type
    if best_hits == 0 and declared_type in schemas:
        return declared_type, 0.35
    conf = min(0.98, 0.45 + 0.12 * best_hits)
    return best_type, round(conf, 3)


def extract_fields(text: str, schema: Dict[str, Any], ocr_conf: float) -> Tuple[Dict[str, ExtractedField], List[str], List[str], bool]:
    extracted: Dict[str, ExtractedField] = {}
    validation_errors: List[str] = []
    is_expired = False

    patterns: Dict[str, str] = schema.get("field_patterns", {})
    for field_name, pattern in patterns.items():
        m = re.search(pattern, text, flags=re.IGNORECASE | re.UNICODE)
        if m:
            val = m.group(1).strip()
            valid = True
            if "date" in field_name:
                parsed = _parse_date(val)
                if parsed is None:
                    valid = False
                    validation_errors.append(f"INVALID_DATE_FORMAT:{field_name}")
                elif field_name == "date_of_birth" and parsed > date.today():
                    valid = False
                    validation_errors.append("FUTURE_DATE_OF_BIRTH")
                elif field_name == "expiry_date" and parsed < date.today():
                    is_expired = True
                    validation_errors.append("DOCUMENT_EXPIRED")
            extracted[field_name] = ExtractedField(
                value=val,
                confidence=round(min(1.0, max(0.0, ocr_conf if ocr_conf > 0 else 0.80)), 3),
                valid_format=valid,
            )

    required: List[str] = schema.get("required_fields", [])
    missing = [req for req in required if req not in extracted]
    return extracted, missing, validation_errors, is_expired


def analyze_document(
    file_bytes: bytes,
    filename: str,
    mime_type: str,
    declared_document_type: Optional[str],
    ocr_engine: MultiEngineOcr,
    known_hashes: Optional[Set[str]] = None,
) -> OcrAnalyzeResponse:
    schemas = load_schemas()
    sha256 = hashlib.sha256(file_bytes).hexdigest()
    is_duplicate = bool(known_hashes and sha256 in known_hashes)

    is_pdf = mime_type == "application/pdf" or filename.lower().endswith(".pdf")
    raw_text = ""
    page_count = 1
    engine_name = "none"
    engine_available = False
    ocr_conf = 0.0

    if is_pdf:
        pdf_text, pages, page_count = extract_pdf_pages(file_bytes)
        if not pages:
            raise ValueError("Empty or unreadable PDF document")
        primary_bgr = pages[0]
        if pdf_text:
            raw_text = pdf_text
            engine_name = "pymupdf-pdf"
            engine_available = True
            ocr_conf = 0.92
    else:
        arr = np.frombuffer(file_bytes, dtype=np.uint8)
        primary_bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if primary_bgr is None:
            raise ValueError("Invalid or corrupted image file")

    enhanced_gray, quality_report = preprocess_and_assess_quality(primary_bgr)
    dhash = compute_dhash(enhanced_gray)

    if not raw_text:
        ocr_res = ocr_engine.extract_from_image(enhanced_gray)
        raw_text = ocr_res.text
        engine_name = ocr_res.engine_name
        engine_available = ocr_res.engine_available
        ocr_conf = ocr_res.mean_confidence

    language = detect_script_language(raw_text)
    predicted_type, class_conf = classify_document(raw_text, schemas, declared_document_type)
    effective_type = declared_document_type if declared_document_type in schemas else predicted_type
    schema = schemas.get(effective_type, schemas["IDENTITY_PROOF"])

    extracted, missing, val_errors, is_expired = extract_fields(raw_text, schema, ocr_conf)
    authenticity = _analyze_authenticity(primary_bgr, bool(schema.get("requires_photo", False)), raw_text)

    if declared_document_type and declared_document_type in schemas and raw_text.strip() and predicted_type != declared_document_type and class_conf >= 0.65:
        val_errors.append(f"DOCUMENT_TYPE_MISMATCH:expected={declared_document_type},predicted={predicted_type}")

    # Determine outcome: VALIDATED | RESUBMISSION_REQUIRED | MANUAL_VERIFICATION_REQUIRED
    if is_duplicate or authenticity.suspicious_alteration_detected or any("MISMATCH" in e for e in val_errors):
        outcome = "MANUAL_VERIFICATION_REQUIRED"
        requires_human = True
        citizen_feedback = {
            "en": "Your document has been queued for manual officer verification due to verification indicators or duplicate check.",
            "mr": "पडताळणी निर्देशक किंवा डुप्लिकेट तपासणीमुळे तुमचा दस्तऐवज अधिकारी तपासणीसाठी पाठवला आहे.",
            "hi": "सत्यापन संकेतकों या डुप्लिकेट जाँच के कारण आपका दस्तावेज़ अधिकारी जाँच के लिए भेजा गया है."
        }
    elif not quality_report.passed and not (is_pdf and engine_name == "pymupdf-pdf" and len(raw_text) >= 20):
        outcome = "RESUBMISSION_REQUIRED"
        requires_human = False
        citizen_feedback = quality_report.feedback
    elif authenticity.requires_official_verification:
        outcome = "MANUAL_VERIFICATION_REQUIRED"
        requires_human = True
        citizen_feedback = {
            "en": "Your document requires manual officer verification (missing expected photo or layout check).",
            "mr": "अपेक्षित फोटो किंवा मांडणी तपासणीसाठी तुमचा दस्तऐवज अधिकारी पडताळणीसाठी पाठवला आहे.",
            "hi": "अपेक्षित फ़ोटो या लेआउट जाँच के लिए आपका दस्तावेज़ अधिकारी सत्यापन हेतु भेजा गया है."
        }
    elif not engine_available:
        outcome = "MANUAL_VERIFICATION_REQUIRED"
        requires_human = True
        citizen_feedback = {
            "en": "Automated image OCR engine is currently unavailable; your document has been queued for manual officer verification.",
            "mr": "स्वयंचलित OCR इंजिन सध्या उपलब्ध नाही; तुमचा दस्तऐवज अधिकारी तपासणीसाठी पाठवला आहे.",
            "hi": "स्वचालित OCR इंजन वर्तमान में उपलब्ध नहीं है; आपका दस्तावेज़ अधिकारी जाँच के लिए भेजा गया है."
        }
    elif is_expired or val_errors or missing:
        outcome = "RESUBMISSION_REQUIRED"
        requires_human = False
        missing_str = ", ".join(missing) if missing else ", ".join(val_errors)
        citizen_feedback = {
            "en": f"Please upload a valid, complete document. Missing or invalid details: {missing_str}.",
            "mr": f"कृपया वैध व पूर्ण दस्तऐवज अपलोड करा. अपूर्ण/अवैध माहिती: {missing_str}.",
            "hi": f"कृपया वैध और पूर्ण दस्तावेज़ अपलोड करें। अपूर्ण/अमान्य विवरण: {missing_str}।"
        }
    else:
        outcome = "VALIDATED"
        requires_human = False
        citizen_feedback = {
            "en": "Document validated and extracted successfully. Ready for officer review.",
            "mr": "दस्तऐवज यशस्वीरित्या तपासला गेला आहे आणि अधिकारी पुनरावलोकनासाठी तयार आहे.",
            "hi": "दस्तावेज़ सफलतापूर्वक सत्यापित हो गया है और अधिकारी समीक्षा के लिए तैयार है।"
        }

    return OcrAnalyzeResponse(
        document_type=effective_type,
        predicted_document_type=predicted_type,
        classification_confidence=class_conf,
        language=language,
        ocr_engine=engine_name,
        engine_available=engine_available,
        page_count=page_count,
        sha256_digest=sha256,
        perceptual_hash=dhash,
        raw_text_preview=raw_text[:400],
        quality=quality_report,
        extracted_fields=extracted,
        missing_fields=missing,
        validation_errors=val_errors,
        is_expired=is_expired,
        is_duplicate_submission=is_duplicate,
        authenticity=authenticity,
        outcome=outcome,
        requires_human_review=requires_human,
        citizen_feedback=citizen_feedback,
    )


def check_consistency(req: ConsistencyRequest) -> ConsistencyResponse:
    inconsistencies: List[str] = []
    duplicate_pairs: List[str] = []

    names: List[Tuple[str, str]] = []
    dobs: List[Tuple[str, str]] = []
    for doc in req.documents:
        name_field = doc.extracted_fields.get("full_name") or doc.extracted_fields.get("applicant_name")
        if name_field and name_field.value.strip():
            names.append((doc.document_id, name_field.value.strip().lower()))
        dob_field = doc.extracted_fields.get("date_of_birth")
        if dob_field and dob_field.value.strip():
            parsed = _parse_date(dob_field.value)
            dobs.append((doc.document_id, parsed.isoformat() if parsed else dob_field.value.strip()))

    if req.expected_applicant_name:
        exp = req.expected_applicant_name.strip().lower()
        for doc_id, nm in names:
            if nm != exp and exp not in nm and nm not in exp:
                inconsistencies.append(f"NAME_MISMATCH_WITH_APPLICATION:{doc_id}")

    distinct_names = {nm for _, nm in names}
    if len(distinct_names) > 1:
        inconsistencies.append("CROSS_DOCUMENT_NAME_MISMATCH")

    distinct_dobs = {d for _, d in dobs}
    if len(distinct_dobs) > 1:
        inconsistencies.append("CROSS_DOCUMENT_DOB_MISMATCH")

    for i in range(len(req.documents)):
        for j in range(i + 1, len(req.documents)):
            a, b = req.documents[i], req.documents[j]
            if a.sha256_digest and b.sha256_digest and a.sha256_digest == b.sha256_digest:
                duplicate_pairs.append(f"{a.document_id}=={b.document_id}:SHA256")
            elif a.perceptual_hash and b.perceptual_hash and hamming_distance_hex(a.perceptual_hash, b.perceptual_hash) <= 4:
                duplicate_pairs.append(f"{a.document_id}~={b.document_id}:DHASH")

    consistent = len(inconsistencies) == 0 and len(duplicate_pairs) == 0
    if consistent:
        return ConsistencyResponse(
            consistent=True,
            outcome="VALIDATED",
            requires_human_review=False,
            citizen_feedback={
                "en": "All submitted documents are consistent.",
                "mr": "सर्व सादर केलेले दस्तऐवज सुसंगत आहेत.",
                "hi": "सभी प्रस्तुत दस्तावेज़ सुसंगत हैं।"
            },
        )
    return ConsistencyResponse(
        consistent=False,
        inconsistencies=inconsistencies,
        duplicate_pairs=duplicate_pairs,
        outcome="MANUAL_VERIFICATION_REQUIRED",
        requires_human_review=True,
        citizen_feedback={
            "en": "Cross-document discrepancies or duplicate documents were detected. Sent for officer verification.",
            "mr": "दस्तऐवजांमध्ये तफावत किंवा डुप्लिकेट दस्तऐवज आढळले आहेत. अधिकारी तपासणीसाठी पाठवले आहे.",
            "hi": "दस्तावेज़ों में विसंगतियाँ या डुप्लिकेट दस्तावेज़ पाए गए हैं। अधिकारी जाँच के लिए भेजा गया है।"
        },
    )
