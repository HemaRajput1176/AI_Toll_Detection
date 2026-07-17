import asyncio

import base64
import json
import os
import threading
import time
import uuid
from dataclasses import dataclass, field
from datetime import datetime
from queue import Empty, Queue
from typing import Any, Literal


import cv2
from fastapi import WebSocket
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..db.database import SessionLocal
from .fraud_engine import evaluate_fraud, analyze_ai_metrics, record_ai_metric_snapshot
from .ocr_service import read_plate_text
from .yolo_service import detect_and_crop_plate, is_model_loaded

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EVIDENCE_DIR = os.path.join(BASE_DIR, "uploads", "camera_evidence")
VIDEOS_DIR = os.path.join(BASE_DIR, "videos")
os.makedirs(EVIDENCE_DIR, exist_ok=True)
os.makedirs(VIDEOS_DIR, exist_ok=True)



@dataclass
class CameraRuntimeState:

    camera_id: int
    name: str
    # Source can be RTSP URL or a local MP4 path.
    # Future RTSP replacement should only change this field.
    rtsp_url: str
    source_type: Literal["rtsp", "mp4"]

    lane_number: str | None
    enabled: bool

    is_online: bool = False
    last_seen_at: datetime | None = None
    last_frame_time: float | None = None
    fps: float | None = None
    resolution: tuple[int, int] | None = None

    last_error: str | None = None
    last_event: dict[str, Any] | None = None
    latest_frame_jpeg: str | None = None
    latest_frame_bytes: bytes | None = None

    stop_flag: bool = False
    lock: threading.Lock = field(default_factory=threading.Lock)



class CameraStreamManager:
    def __init__(self) -> None:
        self.cameras: dict[int, CameraRuntimeState] = {}
        self.clients: set[WebSocket] = set()
        self.running = False
        self.frame_queue: Queue[dict[str, Any]] = Queue(maxsize=256)
        # Track per-camera worker threads to prevent thread explosion
        self._camera_threads: dict[int, threading.Thread] = {}

    def register_client(self, websocket: WebSocket) -> None:
        self.clients.add(websocket)

    def unregister_client(self, websocket: WebSocket) -> None:
        self.clients.discard(websocket)

    def snapshot(self) -> list[dict[str, Any]]:
        return [
            {
                "id": state.camera_id,
                "name": state.name,
                "lane_number": state.lane_number,
                "enabled": state.enabled,
                "source_type": state.source_type,

                "is_online": state.is_online,
                "last_seen_at": state.last_seen_at.isoformat() if state.last_seen_at else None,
                "last_error": state.last_error,
                "latest_frame": state.latest_frame_jpeg,
                "last_event": state.last_event,
            }
            for state in self.cameras.values()
        ]

    async def broadcast(self, payload: dict[str, Any]) -> None:
        if not self.clients:
            return
        data = json.dumps(payload, default=str)
        dead: list[WebSocket] = []
        for client in list(self.clients):
            try:
                await client.send_text(data)
            except Exception:
                dead.append(client)
        for client in dead:
            self.unregister_client(client)

    def upsert_camera(self, row: Any) -> None:
        camera_id = int(row.id)
        state = self.cameras.get(camera_id)
        is_mp4 = self._is_local_mp4_source(str(row.rtsp_url or ""))
        source_type = "mp4" if is_mp4 else "rtsp"

        if state is None:
            state = CameraRuntimeState(
                camera_id=camera_id,
                name=row.name,
                rtsp_url=row.rtsp_url,
                source_type=source_type, 
                lane_number=row.lane_number,
                enabled=bool(row.enabled),
            )

            self.cameras[camera_id] = state
        else:
            state.name = row.name
            state.rtsp_url = row.rtsp_url
            state.source_type = source_type
            state.lane_number = row.lane_number
            state.enabled = bool(row.enabled)

        state.is_online = bool(row.is_online)
        state.last_seen_at = row.last_seen_at
        state.last_error = row.last_error
        if not self.running and state.enabled:
            self.start()

    def remove_camera(self, camera_id: int) -> None:
        state = self.cameras.pop(camera_id, None)
        if state:
            state.stop_flag = True
        # Clean up dead thread reference
        self._camera_threads.pop(camera_id, None)

    def start(self) -> None:
        if self.running:
            return
        self.running = True
        threading.Thread(target=self._run_loop, daemon=True).start()
        threading.Thread(target=self._worker_loop, daemon=True).start()

    def _run_loop(self) -> None:
        while self.running:
            if not self.cameras:
                time.sleep(1)
                continue
            for camera_id, state in list(self.cameras.items()):
                if not state.enabled or state.stop_flag:
                    continue
                existing = self._camera_threads.get(camera_id)
                # Only spawn a new thread if there is no live thread for this camera
                if existing is None or not existing.is_alive():
                    t = threading.Thread(
                        target=self._process_camera,
                        args=(state,),
                        daemon=True,
                        name=f"cam-worker-{camera_id}",
                    )
                    self._camera_threads[camera_id] = t
                    t.start()
            time.sleep(2.0)  # Poll every 2 s to detect dead threads and restart them

    def _is_local_mp4_source(self, source: str) -> bool:
        # Heuristic: RTSP/HTTP URLs won't be local.
        if source.startswith(("rtsp://", "http://", "https://")):
            return False
        return source.lower().endswith(".mp4")

    def _open_capture(self, state: CameraRuntimeState) -> cv2.VideoCapture | None:
        # If rtsp_url points to a local mp4, ensure it's a real filesystem path.
        # DB stores absolute paths from backend/videos/*.mp4.
        source = state.rtsp_url
        if self._is_local_mp4_source(source):
            # Normalize to an absolute path and validate existence.
            source = os.path.abspath(source)
            if not os.path.isfile(source):
                return None

        cap = cv2.VideoCapture(source)
        if cap is None or not cap.isOpened():
            return None

        try:
            width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
            height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
            state.resolution = (width, height) if width and height else None
            fps = float(cap.get(cv2.CAP_PROP_FPS) or 0)
            # Some MP4 containers report 0 FPS; keep None then.
            state.fps = fps if fps > 0 else None
        except Exception:
            pass
        return cap

    def _mark_offline(self, state: CameraRuntimeState, error: str) -> None:
        state.is_online = False
        state.last_error = error
        state.last_seen_at = datetime.utcnow()
        # Best-effort persistence; keep existing behavior.
        try:
            self._persist_camera_state(state)
        except Exception:
            pass

    def _process_camera(self, state: CameraRuntimeState) -> None:
        cap = self._open_capture(state)
        if not cap:
            self._mark_offline(state, "Unable to open video source")
            return

        frame_idx = 0
        last_emit = 0.0
        try:
            while state.enabled and not state.stop_flag:
                ok, frame = cap.read()
                if not ok or frame is None:
                    # MP4 end-of-stream: loop back to frame 0 without interrupting the stream.
                    if self._is_local_mp4_source(state.rtsp_url):
                        try:
                            cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        except Exception:
                            pass
                        frame_idx = 0
                        continue

                    self._mark_offline(state, "Stream read failed")
                    break

                state.is_online = True
                state.last_seen_at = datetime.utcnow()

                # Frame gate: process every Nth frame (configurable; default every 2nd)
                _skip = getattr(state, "process_every_nth_frame", 2) or 2
                if frame_idx % max(1, _skip) != 0:
                    frame_idx += 1
                    continue

                # Emit gating to keep WS/event rate stable
                now = time.time()
                if now - last_emit < 0.5:
                    frame_idx += 1
                    continue
                last_emit = now

                ok_enc, buffer = cv2.imencode(".jpg", frame)
                if ok_enc:
                    frame_bytes = buffer.tobytes()
                    state.latest_frame_bytes = frame_bytes
                    state.latest_frame_jpeg = base64.b64encode(frame_bytes).decode("utf-8")
                    self._enqueue_job(state, frame, frame_bytes)

                frame_idx += 1
        finally:
            try:
                cap.release()
            except Exception:
                pass


    def _enqueue_job(self, state: CameraRuntimeState, frame: Any, frame_bytes: bytes) -> None:
        try:
            self.frame_queue.put_nowait(
                {
                    "camera_id": state.camera_id,
                    "camera_name": state.name,
                    "lane_number": state.lane_number,
                    "frame": frame,
                    "frame_bytes": frame_bytes,
                }
            )
        except Exception:
            pass

    def _worker_loop(self) -> None:
        while self.running:
            try:
                job = self.frame_queue.get(timeout=1)
            except Empty:
                continue
            try:
                self._handle_frame(job)
            finally:
                self.frame_queue.task_done()

    def _handle_frame(self, job: dict[str, Any]) -> None:
        started = time.perf_counter()
        state = self.cameras.get(int(job["camera_id"]))
        frame = job["frame"]
        frame_bytes = job["frame_bytes"]
        if state is None:
            return
        if not is_model_loaded():
            state.last_error = "YOLO model unavailable"
            self._persist_camera_state(state)
            return

        cropped, _full_img, confidence, bbox = detect_and_crop_plate(frame_bytes)
        plate_text = "UNKNOWN"
        ocr_conf = 0.0
        plate_crop_path = None
        if cropped is not None:
            plate_text, ocr_conf = read_plate_text(cropped)
            plate_filename = f"plate_{state.camera_id}_{uuid.uuid4().hex}.jpg"
            plate_crop_path = os.path.join(EVIDENCE_DIR, plate_filename)
            cv2.imwrite(plate_crop_path, cropped)

        event_id = uuid.uuid4().hex[:10].upper()
        fraud_db = SessionLocal()
        try:
            fraud_result = evaluate_fraud(plate_text, None, fraud_db)
        finally:
            fraud_db.close()

        risk_score = float(fraud_result.get("score", 0))
        category = fraud_result.get("category", "Unknown")
        fraud_status = "Fraud Suspected" if risk_score >= 70 else "Clear"
        ai_confidence = round(((confidence * 100) + (ocr_conf * 100)) / 2, 2)
        image_filename = f"frame_{state.camera_id}_{event_id}.jpg"
        image_path = os.path.join(EVIDENCE_DIR, image_filename)
        cv2.imwrite(image_path, frame)

        payload = {
            "type": "camera_event",
            "camera": {
                "id": state.camera_id,
                "name": state.name,
                "lane_number": state.lane_number,
                "is_online": True,
                "source_type": state.source_type,
            },

            "event": {
                "id": event_id,
                "vehicle_type": category,
                "plate_number": plate_text,
                "detection_confidence": round(float(confidence) * 100, 2),
                "ocr_confidence": round(ocr_conf * 100, 2),
                "ai_confidence": ai_confidence,
                "processing_ms": round((time.perf_counter() - started) * 1000, 2),
                "fraud_status": fraud_status,
                "fraud_reason": category,
                "timestamp": datetime.utcnow().isoformat(),
                "bbox": bbox,
                "image_path": image_path,
                "plate_crop_path": plate_crop_path,
                "frame_jpeg": state.latest_frame_jpeg,
            },
        }
        self.latest_event(state, payload, risk_score)

    def latest_event(self, state: CameraRuntimeState, payload: dict[str, Any], risk_score: float) -> None:
        state.last_event = payload["event"]
        self._persist_event(state, payload["event"], risk_score)
        try:
            loop = asyncio.get_running_loop()
            asyncio.run_coroutine_threadsafe(self.broadcast(payload), loop)
        except RuntimeError:
            # No running event loop — broadcast skipped. WS snapshot poll will pick it up.
            pass

    def _persist_event(self, state: CameraRuntimeState, event: dict[str, Any], risk_score: float) -> None:
        db: Session = SessionLocal()
        try:
            db.execute(
                text(
                    """
                    INSERT INTO camera_events
                    (camera_id, camera_name, lane_number, vehicle_type, plate_number, detection_confidence,
                     fraud_status, image_path, plate_crop_path, bbox, event_meta)
                    VALUES
                    (:camera_id, :camera_name, :lane_number, :vehicle_type, :plate_number, :detection_confidence,
                     :fraud_status, :image_path, :plate_crop_path, :bbox, :event_meta)
                    """
                ),
                {
                    "camera_id": state.camera_id,
                    "camera_name": state.name,
                    "lane_number": state.lane_number,
                    "vehicle_type": event.get("vehicle_type"),
                    "plate_number": event.get("plate_number"),
                    "detection_confidence": event.get("detection_confidence"),
                    "fraud_status": event.get("fraud_status"),
                    "image_path": event.get("image_path"),
                    "plate_crop_path": event.get("plate_crop_path"),
                    "bbox": json.dumps(event.get("bbox")),
                    "event_meta": json.dumps({"risk_score": risk_score, "timestamp": event.get("timestamp"), "processing_ms": event.get("processing_ms")}),
                    # confidence is embedded in the event payload and can be extracted from the frontend payload
                },
            )
            db.commit()
            metrics = analyze_ai_metrics(db)
            record_ai_metric_snapshot(
                db,
                total_detections=metrics["total_detections"],
                fraud_detections=1 if event.get("fraud_status") != "Clear" else 0,
                false_positives=metrics["false_positives"],
                average_processing_time_ms=float(event.get("processing_ms") or 0),
                average_ai_confidence=float(event.get("ai_confidence") or 0),
                average_risk_score=risk_score,
                ai_confidence_distribution=metrics["ai_confidence_distribution"],
                risk_score_distribution=metrics["risk_score_distribution"],
            )
        except Exception:
            db.rollback()
        finally:
            db.close()

    def _persist_camera_state(self, state: CameraRuntimeState) -> None:
        db: Session = SessionLocal()
        try:
            db.execute(
                text(
                    """
                    UPDATE cameras
                    SET is_online = :is_online, last_seen_at = :last_seen_at, last_error = :last_error
                    WHERE id = :id
                    """
                ),
                {
                    "id": state.camera_id,
                    "is_online": state.is_online,
                    "last_seen_at": state.last_seen_at,
                    "last_error": state.last_error,
                },
            )
            db.commit()
        except Exception:
            db.rollback()
        finally:
            db.close()

    def get_camera(self, camera_id: int) -> CameraRuntimeState | None:
        return self.cameras.get(camera_id)


camera_manager = CameraStreamManager()


def _scan_mp4_videos() -> list[tuple[str, str]]:
    """Return list of (camera_name, absolute_video_path) discovered in backend/videos/*.mp4."""
    try:
        if not os.path.isdir(VIDEOS_DIR):
            return []
        files = [f for f in os.listdir(VIDEOS_DIR) if f.lower().endswith(".mp4")]
        files.sort()
        out: list[tuple[str, str]] = []
        for fname in files:
            camera_name = os.path.splitext(fname)[0]
            abs_path = os.path.join(VIDEOS_DIR, fname)
            out.append((camera_name, abs_path))
        return out
    except Exception:
        return []


def load_cameras_from_db() -> None:
    db: Session = SessionLocal()
    try:
        rows = db.execute(
            text("SELECT id, name, rtsp_url, lane_number, enabled, is_online, last_seen_at, last_error FROM cameras")
        ).fetchall()
        for row in rows:
            camera_manager.upsert_camera(row)

        # Video folder simulation: auto-register any MP4 files that are not already present in DB.
        existing_sources = {
            str(row._mapping["rtsp_url"] or "")
            for row in db.execute(text("SELECT rtsp_url FROM cameras")).fetchall()
        }
        for camera_name, abs_path in _scan_mp4_videos():
            if abs_path in existing_sources:
                continue
            db.execute(
                text(
                    """
                    INSERT INTO cameras
                    (name, rtsp_url, location, lane_number, enabled, frame_skip, process_every_nth_frame,
                     ai_conf_threshold, ocr_conf_threshold, is_online)
                    VALUES
                    (:name, :rtsp_url, NULL, NULL, true, 2, 2, 0.35, 0.4, false)
                    """
                ),
                {"name": camera_name, "rtsp_url": abs_path},
            )
        db.commit()

        rows2 = db.execute(
            text("SELECT id, name, rtsp_url, lane_number, enabled, is_online, last_seen_at, last_error FROM cameras")
        ).fetchall()
        for row in rows2:
            camera_manager.upsert_camera(row)
    finally:
        db.close()



def test_camera_connection(rtsp_url: str, timeout: int = 5) -> tuple[bool, str]:
    cap = cv2.VideoCapture(rtsp_url)
    start = time.time()
    while time.time() - start < timeout:
        if cap.isOpened():
            ok, _frame = cap.read()
            if ok:
                cap.release()
                return True, "Camera connected"
        time.sleep(0.25)
    cap.release()
    return False, "Unable to connect to RTSP stream"
