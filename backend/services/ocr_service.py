# services/ocr_service.py
import os
import re
import cv2
import numpy as np

ENABLE_AI_INFERENCE = os.getenv("ENABLE_AI_INFERENCE", "true").lower() == "true"

reader = None
print(f"Initializing OCR Service (ENABLE_AI_INFERENCE={ENABLE_AI_INFERENCE})...")

try:
    import easyocr
    print("Loading EasyOCR Reader engine ('en')...")
    reader = easyocr.Reader(['en'], gpu=False)
    print("[SUCCESS] EasyOCR Reader initialized successfully!")
except Exception as e:
    print(f"[ERROR] Failed to initialize EasyOCR reader: {e}")
    reader = None

# Regex patterns matching Indian license plate formats
INDIAN_PLATE_PATTERN = re.compile(
    r'([A-Z]{2}\s*[0-9]{1,2}\s*[A-Z]{1,3}\s*[0-9]{4}|[0-9]{2}\s*BH\s*[0-9]{4}\s*[A-Z]{1,2})',
    re.IGNORECASE
)


def preprocess_image_for_ocr(img_np: np.ndarray) -> np.ndarray:
    """
    Enhances contrast and resolution of plate image for high EasyOCR recognition accuracy.
    """
    if img_np is None or img_np.size == 0:
        return img_np

    # Upscale small images
    h, w = img_np.shape[:2]
    if h < 60 or w < 120:
        scale = max(2.5, 120.0 / max(h, 1))
        img_np = cv2.resize(img_np, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)

    # Convert to grayscale if BGR
    if len(img_np.shape) == 3 and img_np.shape[2] == 3:
        gray = cv2.cvtColor(img_np, cv2.COLOR_BGR2GRAY)
    else:
        gray = img_np

    # Apply CLAHE (Contrast Limited Adaptive Histogram Equalization)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)
    return enhanced


def clean_extracted_plate(raw_text: str) -> str:
    """
    Extracts valid Indian license plate structure from raw text using regex.
    Example: 'BMW 320d KA 64 N 0099 FANCY NUMBER' -> 'KA64N0099'
    """
    raw_upper = (raw_text or "").upper()
    matches = INDIAN_PLATE_PATTERN.findall(raw_upper)
    if matches:
        return re.sub(r'[^A-Z0-9]', '', matches[0])
    
    # Fallback: strip non-alphanumeric characters
    cleaned = re.sub(r'[^A-Z0-9]', '', raw_upper)
    return cleaned


def read_plate_text(cropped_image: np.ndarray, full_image: np.ndarray | None = None) -> tuple[str, float]:
    """
    Extracts real license plate text from cropped plate image or full image using EasyOCR.
    """
    if reader is None:
        print("[OCR WARNING] EasyOCR reader not loaded.")
        return "UNKNOWN", 0.0

    target_images = []
    if cropped_image is not None and cropped_image.size > 0:
        target_images.append(("cropped", cropped_image))
    if full_image is not None and full_image.size > 0:
        target_images.append(("full", full_image))

    best_text = "UNKNOWN"
    best_conf = 0.0

    for source_label, img in target_images:
        try:
            processed = preprocess_image_for_ocr(img)
            results = reader.readtext(processed)

            if not results:
                # Try raw image without CLAHE preprocessing as fallback
                results = reader.readtext(img)

            if results:
                raw_combined = " ".join([res[1] for res in results])
                
                # Check individual text box results first for exact plate match
                matched_plate = None
                for res in results:
                    text_box = res[1]
                    clean_box = clean_extracted_plate(text_box)
                    if re.match(r'^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{4}$', clean_box):
                        matched_plate = clean_box
                        break

                if not matched_plate:
                    matched_plate = clean_extracted_plate(raw_combined)

                confidences = [float(res[2]) for res in results if len(res) > 2]
                avg_conf = sum(confidences) / len(confidences) if confidences else 0.85

                print(f"[OCR SUCCESS ({source_label})] Raw: '{raw_combined}' -> Matched Plate: '{matched_plate}' (Conf: {avg_conf:.2%})")

                if len(matched_plate) >= 4 and (avg_conf > best_conf or best_text == "UNKNOWN"):
                    best_text = matched_plate
                    best_conf = avg_conf

                    # Break early if clean Indian plate format matched
                    if re.match(r'^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{4}$', best_text):
                        break
        except Exception as e:
            print(f"[OCR ERROR ({source_label})]: {e}")

    return best_text if best_text != "" else "UNKNOWN", round(best_conf, 4)
