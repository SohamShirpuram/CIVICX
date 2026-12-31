from dataclasses import dataclass
import io
import shutil
from typing import List, Optional, Tuple
import cv2
import fitz  # PyMuPDF
import numpy as np
from PIL import Image


@dataclass
class OcrExtractionResult:
    engine_name: str
    engine_available: bool
    text: str
    mean_confidence: float


def detect_script_language(text: str) -> str:
    if not text:
        return "en"
    devanagari = sum(1 for ch in text if "\u0900" <= ch <= "\u097F")
    latin = sum(1 for ch in text if ("A" <= ch <= "Z") or ("a" <= ch <= "z"))
    if devanagari > max(5, latin // 3):
        marathi_markers = ("दाखला", "नाव", "जन्म", "मृत्यू", "परवाना", "प्रभाग", "पत्ता", "नांदेड", "अर्जदार", "महाराष्ट्र")
        if any(m in text for m in marathi_markers):
            return "mr"
        return "hi"
    return "en"


def extract_pdf_pages(pdf_bytes: bytes, max_pages: int = 5) -> Tuple[str, List[np.ndarray], int]:
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    total_pages = len(doc)
    texts: List[str] = []
    images: List[np.ndarray] = []
    for idx in range(min(total_pages, max_pages)):
        page = doc[idx]
        txt = (page.get_text("text") or "").strip()
        if txt:
            texts.append(txt)
        pix = page.get_pixmap(dpi=150)
        img = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
        images.append(cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR))
    return "\n".join(texts).strip(), images, total_pages


class MultiEngineOcr:
    def __init__(self) -> None:
        self._rapid = None
        try:
            from rapidocr_onnxruntime import RapidOCR  # type: ignore
            self._rapid = RapidOCR()
        except Exception:
            self._rapid = None
        self._tesseract_cmd = shutil.which("tesseract")

    def available_engines(self) -> List[str]:
        engines = ["pymupdf-pdf"]
        if self._rapid is not None:
            engines.append("rapidocr-onnxruntime")
        if self._tesseract_cmd is not None:
            engines.append("tesseract")
        return engines

    def extract_from_image(self, gray_image: np.ndarray, lang_hint: str = "eng+hin+mar") -> OcrExtractionResult:
        if self._rapid is not None:
            try:
                res, _ = self._rapid(gray_image)
                if res:
                    lines = [item[1] for item in res if len(item) >= 2 and item[1]]
                    confs = [float(item[2]) for item in res if len(item) >= 3 and item[2] is not None]
                    mean_conf = sum(confs) / len(confs) if confs else 0.75
                    return OcrExtractionResult("rapidocr-onnxruntime", True, "\n".join(lines), round(mean_conf, 3))
            except Exception:
                pass

        if self._tesseract_cmd is not None:
            try:
                import pytesseract  # type: ignore
                data = pytesseract.image_to_data(
                    gray_image, lang=lang_hint, output_type=pytesseract.Output.DICT
                )
                words = []
                confs = []
                for txt, conf in zip(data.get("text", []), data.get("conf", [])):
                    t = (txt or "").strip()
                    if t:
                        words.append(t)
                        try:
                            c = float(conf)
                            if c >= 0:
                                confs.append(min(1.0, c / 100.0))
                        except (ValueError, TypeError):
                            pass
                mean_conf = sum(confs) / len(confs) if confs else 0.0
                return OcrExtractionResult("tesseract", True, " ".join(words), round(mean_conf, 3))
            except Exception:
                pass

        return OcrExtractionResult("none", False, "", 0.0)
