from typing import Tuple
import cv2
import numpy as np
from .models import QualityReport


MIN_WIDTH = 500
MIN_HEIGHT = 400
MIN_BLUR_LAPLACIAN = 60.0
MIN_BRIGHTNESS = 45.0
MAX_BRIGHTNESS = 253.0
MIN_CONTRAST = 10.0
MAX_GLARE_RATIO = 0.96
MAX_SHADOW_RATIO = 0.35


def _estimate_skew_angle(gray: np.ndarray) -> float:
    edges = cv2.Canny(gray, 50, 150, apertureSize=3)
    lines = cv2.HoughLinesP(edges, 1, np.pi / 180.0, threshold=80, minLineLength=max(40, gray.shape[1] // 6), maxLineGap=20)
    if lines is None or len(lines) == 0:
        return 0.0
    angles = []
    for line in lines[:80]:
        vals = np.asarray(line).reshape(-1)
        if len(vals) < 4:
            continue
        x1, y1, x2, y2 = float(vals[0]), float(vals[1]), float(vals[2]), float(vals[3])
        dx = x2 - x1
        dy = y2 - y1
        if abs(dx) < 5:
            continue
        angle = np.degrees(np.arctan2(dy, dx))
        if -35.0 <= angle <= 35.0:
            angles.append(angle)
    if not angles:
        return 0.0
    return float(np.median(angles))


def _rotate_image(image: np.ndarray, angle_deg: float) -> np.ndarray:
    h, w = image.shape[:2]
    center = (w // 2, h // 2)
    mat = cv2.getRotationMatrix2D(center, angle_deg, 1.0)
    return cv2.warpAffine(image, mat, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def _check_cropped_edges(gray: np.ndarray) -> bool:
    h, w = gray.shape[:2]
    if h < 40 or w < 40:
        return True
    edges = cv2.Canny(gray, 60, 160)
    border = 4
    top_density = float(np.mean(edges[:border, :] > 0))
    bottom_density = float(np.mean(edges[-border:, :] > 0))
    left_density = float(np.mean(edges[:, :border] > 0))
    right_density = float(np.mean(edges[:, -border:] > 0))
    # High edge density flush against >= 2 outer borders indicates text/document cut off at edges
    touching = sum(1 for d in (top_density, bottom_density, left_density, right_density) if d > 0.14)
    return touching >= 2


def preprocess_and_assess_quality(image_bgr: np.ndarray) -> Tuple[np.ndarray, QualityReport]:
    h, w = image_bgr.shape[:2]
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)

    is_low_res = w < MIN_WIDTH or h < MIN_HEIGHT
    blur_score = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    is_blurry = blur_score < MIN_BLUR_LAPLACIAN

    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))
    is_poor_lighting = brightness < MIN_BRIGHTNESS or brightness > MAX_BRIGHTNESS or contrast < MIN_CONTRAST

    glare_ratio = float(np.mean(gray >= 248))
    shadow_ratio = float(np.mean(gray <= 28))
    has_glare_or_shadow = glare_ratio > MAX_GLARE_RATIO or shadow_ratio > MAX_SHADOW_RATIO

    angle = _estimate_skew_angle(gray)
    rotation_corrected = False
    processed = image_bgr.copy()
    if abs(angle) >= 2.0:
        processed = _rotate_image(processed, angle)
        rotation_corrected = True

    proc_gray = cv2.cvtColor(processed, cv2.COLOR_BGR2GRAY)
    is_cropped = _check_cropped_edges(proc_gray)

    # Contrast enhancement (CLAHE) + light denoising for OCR
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced_gray = clahe.apply(proc_gray)
    denoised = cv2.fastNlMeansDenoising(enhanced_gray, None, h=6, templateWindowSize=7, searchWindowSize=21)

    issues = []
    if is_low_res:
        issues.append("LOW_RESOLUTION")
    if is_blurry:
        issues.append("BLURRY_IMAGE")
    if is_poor_lighting:
        issues.append("POOR_LIGHTING_OR_CONTRAST")
    if has_glare_or_shadow:
        issues.append("GLARE_OR_SHADOW_DETECTED")
    if is_cropped:
        issues.append("CROPPED_OR_MISSING_EDGES")

    unreadable_suspected = is_blurry and is_low_res
    if unreadable_suspected:
        issues.append("UNREADABLE_TEXT")

    score = 1.0
    if is_low_res:
        score -= 0.25
    if is_blurry:
        score -= 0.30
    if is_poor_lighting:
        score -= 0.20
    if has_glare_or_shadow:
        score -= 0.15
    if is_cropped:
        score -= 0.20
    score = max(0.0, round(score, 3))

    passed = len(issues) == 0 and score >= 0.60

    if passed:
        feedback = {
            "en": "Document image quality is clear and readable.",
            "mr": "दस्तऐवजाची प्रतिमा स्पष्ट आणि वाचण्यायोग्य आहे.",
            "hi": "दस्तावेज़ की छवि स्पष्ट और पढ़ने योग्य है."
        }
    else:
        feedback = {
            "en": f"Please upload a clearer document photo. Issues detected: {', '.join(issues)}.",
            "mr": f"कृपया अधिक स्पष्ट दस्तऐवजाचा फोटो अपलोड करा. आढळलेल्या त्रुटी: {', '.join(issues)}.",
            "hi": f"कृपया अधिक स्पष्ट दस्तावेज़ फ़ोटो अपलोड करें। पाई गई समस्याएँ: {', '.join(issues)}."
        }

    report = QualityReport(
        passed=passed,
        quality_score=score,
        blur_score=round(blur_score, 2),
        is_blurry=is_blurry,
        is_low_resolution=is_low_res,
        brightness=round(brightness, 2),
        contrast=round(contrast, 2),
        is_poor_lighting=is_poor_lighting,
        glare_ratio=round(glare_ratio, 4),
        shadow_ratio=round(shadow_ratio, 4),
        has_glare_or_shadow=has_glare_or_shadow,
        rotation_angle_deg=round(angle, 2),
        rotation_corrected=rotation_corrected,
        is_cropped_or_missing_edges=is_cropped,
        unreadable_text_suspected=unreadable_suspected,
        issues=issues,
        feedback=feedback,
    )
    return denoised, report
