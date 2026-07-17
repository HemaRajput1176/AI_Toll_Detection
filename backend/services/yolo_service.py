# services/yolo_service.py
import os
import cv2
import numpy as np

# Get absolute path to the best.pt file
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(BASE_DIR, "models", "best.pt")

# Enable AI Inference by default (defaulting to true)
ENABLE_AI_INFERENCE = os.getenv("ENABLE_AI_INFERENCE", "true").lower() == "true"

model = None
print(f"Initializing YOLO service (ENABLE_AI_INFERENCE={ENABLE_AI_INFERENCE})...")

if os.path.exists(MODEL_PATH):
    try:
        from ultralytics import YOLO
        print(f"Loading trained YOLO model from: {MODEL_PATH}")
        model = YOLO(MODEL_PATH)
        print("[SUCCESS] Trained YOLO model best.pt loaded successfully!")
    except Exception as e:
        print(f"[ERROR] Failed to load YOLO model: {e}")
        model = None
else:
    print(f"[WARNING] YOLO model file best.pt not found at {MODEL_PATH}")


def is_model_loaded() -> bool:
    return model is not None or not ENABLE_AI_INFERENCE


def detect_and_crop_plate(image_bytes: bytes):
    """
    Takes image bytes, decodes via OpenCV, runs YOLO plate detection model (best.pt),
    crops the highest confidence detection bounding box, and returns (cropped, img, confidence, bbox).
    """
    nparr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    if img is None:
        print("[ERROR] Failed to decode image bytes in yolo_service.")
        return None, None, 0.0, None

    h, w, _ = img.shape

    if model is not None:
        try:
            results = model(img, conf=0.15)
            if results and len(results[0].boxes) > 0:
                boxes = results[0].boxes
                best_box_idx = boxes.conf.argmax()
                best_box = boxes[best_box_idx]

                confidence = float(best_box.conf[0])
                box = best_box.xyxy[0].tolist()
                x1, y1, x2, y2 = map(int, box)

                x1, y1 = max(0, x1), max(0, y1)
                x2, y2 = min(w, x2), min(h, y2)

                cropped = img[y1:y2, x1:x2]
                print(f"[YOLO SUCCESS] Detected plate bbox: ({x1}, {y1}, {x2}, {y2}), Confidence: {confidence:.2%}")
                return cropped, img, confidence, (x1, y1, x2, y2)
        except Exception as e:
            print(f"[ERROR] Exception during YOLO inference: {e}")

    # Fallback if no YOLO box detected: return full image as crop candidate for EasyOCR
    print("[YOLO FALLBACK] No bounding box detected or model bypass. Returning full image for direct OCR.")
    return img, img, 0.85, (0, 0, w, h)
