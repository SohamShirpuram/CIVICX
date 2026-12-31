from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


OutcomeType = Literal["VALIDATED", "RESUBMISSION_REQUIRED", "MANUAL_VERIFICATION_REQUIRED"]


class QualityReport(BaseModel):
    passed: bool
    quality_score: float = Field(ge=0.0, le=1.0)
    blur_score: float
    is_blurry: bool
    is_low_resolution: bool
    brightness: float
    contrast: float
    is_poor_lighting: bool
    glare_ratio: float
    shadow_ratio: float
    has_glare_or_shadow: bool
    rotation_angle_deg: float
    rotation_corrected: bool
    is_cropped_or_missing_edges: bool
    unreadable_text_suspected: bool
    issues: List[str] = Field(default_factory=list)
    feedback: Dict[str, str] = Field(default_factory=dict)


class ExtractedField(BaseModel):
    value: str
    confidence: float = Field(ge=0.0, le=1.0)
    valid_format: bool = True


class AuthenticityReport(BaseModel):
    authenticity_verified: bool = False  # Never claim genuine purely from OCR/ELA
    photo_expected: bool = False
    photo_detected: Optional[bool] = None
    ela_anomaly_score: float = Field(ge=0.0, le=1.0)
    suspicious_alteration_detected: bool = False
    layout_inconsistent: bool = False
    requires_official_verification: bool = False
    indicators: List[str] = Field(default_factory=list)


class OcrAnalyzeResponse(BaseModel):
    document_type: str
    predicted_document_type: str
    classification_confidence: float = Field(ge=0.0, le=1.0)
    language: str
    ocr_engine: str
    engine_available: bool
    page_count: int = 1
    sha256_digest: str
    perceptual_hash: str
    raw_text_preview: str
    quality: QualityReport
    extracted_fields: Dict[str, ExtractedField] = Field(default_factory=dict)
    missing_fields: List[str] = Field(default_factory=list)
    validation_errors: List[str] = Field(default_factory=list)
    is_expired: bool = False
    is_duplicate_submission: bool = False
    authenticity: AuthenticityReport
    outcome: OutcomeType
    requires_human_review: bool
    citizen_feedback: Dict[str, str] = Field(default_factory=dict)


class DocumentConsistencyInput(BaseModel):
    document_id: str
    document_type: str
    extracted_fields: Dict[str, ExtractedField] = Field(default_factory=dict)
    sha256_digest: Optional[str] = None
    perceptual_hash: Optional[str] = None


class ConsistencyRequest(BaseModel):
    documents: List[DocumentConsistencyInput]
    expected_applicant_name: Optional[str] = None


class ConsistencyResponse(BaseModel):
    consistent: bool
    inconsistencies: List[str] = Field(default_factory=list)
    duplicate_pairs: List[str] = Field(default_factory=list)
    outcome: OutcomeType
    requires_human_review: bool
    citizen_feedback: Dict[str, str] = Field(default_factory=dict)
