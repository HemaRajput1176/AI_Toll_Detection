import asyncio
import os
import time
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..db.database import get_db
from ..services.camera_service import EVIDENCE_DIR, camera_manager, load_cameras_from_db, test_camera_connection

router = APIRouter(prefix="/api/cameras", tags=["cameras"])


class CameraCreate(BaseModel):
    name: str
    rtsp_url: str
    location: str | None = None
    lane_number: str | None = None
    enabled: bool = True
    frame_skip: int = 2
    process_every_nth_frame: int = 2
    ai_conf_threshold: float = Field(default=0.35, ge=0.0, le=1.0)
    ocr_conf_threshold: float = Field(default=0.4, ge=0.0, le=1.0)


class CameraUpdate(CameraCreate):
    name: str | None = None
    rtsp_url: str | None = None
    location: str | None = None
    lane_number: str | None = None
    enabled: bool | None = None
    frame_skip: int | None = None
    process_every_nth_frame: int | None = None
    ai_conf_threshold: float | None = Field(default=None, ge=0.0, le=1.0)
    ocr_conf_threshold: float | None = Field(default=None, ge=0.0, le=1.0)


class EventFilters(BaseModel):
    camera_id: int | None = None
    fraud_status: str | None = None
    plate_number: str | None = None
    limit: int = 100


def _fetch_cameras(db: Session):
    rows = db.execute(text("SELECT * FROM cameras ORDER BY id DESC")).fetchall()
    return [dict(row._mapping) for row in rows]


@router.get("")
def list_cameras(db: Session = Depends(get_db)):
    return _fetch_cameras(db)


@router.post("")
def create_camera(payload: CameraCreate, db: Session = Depends(get_db)):
    result = db.execute(
        text(
            """
            INSERT INTO cameras
            (name, rtsp_url, location, lane_number, enabled, frame_skip, process_every_nth_frame, ai_conf_threshold, ocr_conf_threshold, is_online)
            VALUES
            (:name, :rtsp_url, :location, :lane_number, :enabled, :frame_skip, :process_every_nth_frame, :ai_conf_threshold, :ocr_conf_threshold, 0)
            RETURNING id
            """
        ),
        payload.model_dump(),
    )
    db.commit()
    camera_id = result.scalar_one()
    row = db.execute(text("SELECT * FROM cameras WHERE id = :id"), {"id": camera_id}).fetchone()
    if row:
        camera_manager.upsert_camera(row)
        return dict(row._mapping)
    return {"id": camera_id}


@router.put("/{camera_id}")
def update_camera(camera_id: int, payload: CameraUpdate, db: Session = Depends(get_db)):
    current = db.execute(text("SELECT * FROM cameras WHERE id = :id"), {"id": camera_id}).fetchone()
    if not current:
        raise HTTPException(status_code=404, detail="Camera not found")
    merged = dict(current._mapping)
    merged.update({k: v for k, v in payload.model_dump(exclude_none=True).items()})
    db.execute(
        text(
            """
            UPDATE cameras
            SET name=:name, rtsp_url=:rtsp_url, location=:location, lane_number=:lane_number,
                enabled=:enabled, frame_skip=:frame_skip, process_every_nth_frame=:process_every_nth_frame,
                ai_conf_threshold=:ai_conf_threshold, ocr_conf_threshold=:ocr_conf_threshold
            WHERE id=:camera_id
            """
        ),
        {
            "name": merged["name"],
            "rtsp_url": merged["rtsp_url"],
            "location": merged.get("location"),
            "lane_number": merged.get("lane_number"),
            "enabled": merged.get("enabled"),
            "frame_skip": merged.get("frame_skip", 2),
            "process_every_nth_frame": merged.get("process_every_nth_frame", 2),
            "ai_conf_threshold": merged.get("ai_conf_threshold", 0.35),
            "ocr_conf_threshold": merged.get("ocr_conf_threshold", 0.4),
            "camera_id": camera_id,
        },
    )
    db.commit()
    row = db.execute(text("SELECT * FROM cameras WHERE id = :id"), {"id": camera_id}).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Camera not found")
    camera_manager.upsert_camera(row)
    return dict(row._mapping)


@router.delete("/{camera_id}")
def delete_camera(camera_id: int, db: Session = Depends(get_db)):
    db.execute(text("DELETE FROM cameras WHERE id = :id"), {"id": camera_id})
    db.commit()
    camera_manager.remove_camera(camera_id)
    return {"ok": True}


@router.patch("/{camera_id}/toggle")
def toggle_camera(camera_id: int, db: Session = Depends(get_db)):
    row = db.execute(text("SELECT enabled FROM cameras WHERE id = :id"), {"id": camera_id}).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Camera not found")
    enabled = not bool(row._mapping["enabled"])
    db.execute(text("UPDATE cameras SET enabled = :enabled WHERE id = :id"), {"enabled": enabled, "id": camera_id})
    db.commit()
    row = db.execute(text("SELECT * FROM cameras WHERE id = :id"), {"id": camera_id}).fetchone()
    if row:
        camera_manager.upsert_camera(row)
        return dict(row._mapping)
    return {"ok": True}


@router.post("/{camera_id}/test")
def test_camera(camera_id: int, db: Session = Depends(get_db)):
    row = db.execute(text("SELECT rtsp_url FROM cameras WHERE id = :id"), {"id": camera_id}).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Camera not found")
    ok, message = test_camera_connection(row._mapping["rtsp_url"])
    return {"ok": ok, "message": message}


@router.get("/health")
def camera_health(db: Session = Depends(get_db)):
    load_cameras_from_db()
    return {"cameras": camera_manager.snapshot()}


@router.get("/{camera_id}/stream")
def stream_camera(camera_id: int):
    camera = camera_manager.get_camera(camera_id)
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")

    boundary = "frame"
    max_idle_s = 60  # Exit if no frame received for this many seconds

    def generator():
        last_frame_time = time.time()
        while True:
            camera_state = camera_manager.get_camera(camera_id)
            if not camera_state:
                break  # Camera was removed — stop the stream
            frame = camera_state.latest_frame_bytes
            if frame:
                last_frame_time = time.time()
                yield (
                    f"--{boundary}\r\n"
                    "Content-Type: image/jpeg\r\n"
                    f"Content-Length: {len(frame)}\r\n\r\n"
                ).encode("utf-8") + frame + b"\r\n"
            else:
                if time.time() - last_frame_time > max_idle_s:
                    break  # No frames for 60 s — give up
                time.sleep(0.05)

    return StreamingResponse(generator(), media_type=f"multipart/x-mixed-replace; boundary={boundary}")


@router.get("/{camera_id}/frame")
def camera_frame(camera_id: int):
    camera = camera_manager.get_camera(camera_id)
    if not camera or not camera.latest_frame_bytes:
        raise HTTPException(status_code=404, detail="Frame not found")
    return StreamingResponse(iter([camera.latest_frame_bytes]), media_type="image/jpeg")


@router.get("/{camera_id}/snapshot")
def camera_snapshot(camera_id: int):
    camera = camera_manager.get_camera(camera_id)
    if not camera or not camera.latest_frame_bytes:
        raise HTTPException(status_code=404, detail="Snapshot not found")
    return StreamingResponse(iter([camera.latest_frame_bytes]), media_type="image/jpeg")


@router.websocket("/ws/camera/{camera_id}")
async def camera_specific_ws(websocket: WebSocket, camera_id: int):
    await websocket.accept()
    try:
        while True:
            camera = camera_manager.get_camera(camera_id)
            await websocket.send_json(
                {
                    "type": "snapshot",
                    "camera_id": camera_id,
                    "camera": {
                        "id": camera_id,
                        "name": camera.name if camera else None,
                        "is_online": bool(camera and camera.is_online),
                        "last_seen_at": camera.last_seen_at.isoformat() if camera and camera.last_seen_at else None,
                        "latest_frame": camera.latest_frame_jpeg if camera else None,
                        "last_error": camera.last_error if camera else None,
                    },
                }
            )
            await asyncio.sleep(1)
    except WebSocketDisconnect:
        return


@router.get("/events")
def list_camera_events(
    camera_id: int | None = Query(default=None),
    fraud_status: str | None = Query(default=None),
    plate_number: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    query = "SELECT * FROM camera_events WHERE 1=1"
    params: dict[str, object] = {}
    if camera_id is not None:
        query += " AND camera_id = :camera_id"
        params["camera_id"] = camera_id
    if fraud_status:
        query += " AND fraud_status = :fraud_status"
        params["fraud_status"] = fraud_status
    if plate_number:
        query += " AND plate_number LIKE :plate_number"
        params["plate_number"] = f"%{plate_number}%"
    query += " ORDER BY timestamp DESC LIMIT :limit"
    params["limit"] = limit
    rows = db.execute(text(query), params).fetchall()
    return [dict(row._mapping) for row in rows]


@router.get("/events/{event_id}/replay")
def replay_camera_event(event_id: int, db: Session = Depends(get_db)):
    row = db.execute(text("SELECT * FROM camera_events WHERE id = :id"), {"id": event_id}).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Event not found")
    data = dict(row._mapping)
    image_path = data.get("image_path")
    plate_crop_path = data.get("plate_crop_path")
    return {
        "event": data,
        "image_url": f"/api/cameras/events/{event_id}/image",
        "plate_crop_url": f"/api/cameras/events/{event_id}/plate-crop" if plate_crop_path else None,
    }


@router.get("/events/{event_id}/image")
def event_image(event_id: int, db: Session = Depends(get_db)):
    row = db.execute(text("SELECT image_path FROM camera_events WHERE id = :id"), {"id": event_id}).fetchone()
    if not row or not row._mapping.get("image_path"):
        raise HTTPException(status_code=404, detail="Image not found")
    return FileResponse(row._mapping["image_path"])


@router.get("/events/{event_id}/plate-crop")
def event_plate_crop(event_id: int, db: Session = Depends(get_db)):
    row = db.execute(text("SELECT plate_crop_path FROM camera_events WHERE id = :id"), {"id": event_id}).fetchone()
    if not row or not row._mapping.get("plate_crop_path"):
        raise HTTPException(status_code=404, detail="Crop not found")
    return FileResponse(row._mapping["plate_crop_path"])


@router.websocket("/ws")
async def camera_ws(websocket: WebSocket):
    await websocket.accept()
    camera_manager.register_client(websocket)
    try:
        while True:
            await websocket.send_json({"type": "snapshot", "cameras": camera_manager.snapshot()})
            await asyncio.sleep(1)
    except WebSocketDisconnect:
        camera_manager.unregister_client(websocket)
    except Exception:
        camera_manager.unregister_client(websocket)


# ── VIDEO SERVING ENDPOINT ────────────────────────────────────────────────
# Serves local video files from the backend/videos/ directory.
# Usage: GET /api/cameras/videos/gate_1.mp4

_VIDEOS_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "videos")


@router.get("/videos/{filename}")
def serve_video(filename: str):
    """Serve an MP4 video file from the backend videos directory."""
    # Sanitise: no path traversal allowed
    safe_name = os.path.basename(filename)
    video_path = os.path.join(_VIDEOS_DIR, safe_name)
    if not os.path.isfile(video_path):
        raise HTTPException(status_code=404, detail=f"Video '{safe_name}' not found in videos directory.")
    return FileResponse(
        video_path,
        media_type="video/mp4",
        headers={
            "Accept-Ranges": "bytes",
            "Cache-Control": "no-cache",
        },
    )

