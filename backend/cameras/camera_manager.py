from __future__ import annotations

import base64
import logging
import threading
from dataclasses import asdict
from pathlib import Path
from typing import Any

from fastapi import WebSocket

from .camera_models import CameraState, CameraSource, infer_source
from .camera_worker import CameraWorker

log = logging.getLogger(__name__)


class CameraManager:
    def __init__(self) -> None:
        self.cameras: dict[int, CameraState] = {}
        self.sources: dict[int, CameraSource] = {}
        self.workers: dict[int, CameraWorker] = {}
        self.clients: set[WebSocket] = set()
        self._lock = threading.RLock()
        self._running = False

    def register_client(self, websocket: WebSocket) -> None:
        self.clients.add(websocket)

    def unregister_client(self, websocket: WebSocket) -> None:
        self.clients.discard(websocket)

    def upsert(self, row: Any) -> CameraState:
        source = str(getattr(row, "rtsp_url", "") or "")
        source_obj = infer_source(source)
        state = self.cameras.get(int(row.id))
        if state is None:
            state = CameraState(
                id=int(row.id),
                name=str(row.name),
                source=source,
                source_type=source_obj.info().source_type,
            )
            self.cameras[state.id] = state
        state.name = str(row.name)
        state.source = source
        state.source_type = source_obj.info().source_type
        state.location = getattr(row, "location", None)
        state.lane_number = getattr(row, "lane_number", None)
        state.online = bool(getattr(row, "is_online", False))
        state.status = "online" if state.online else "offline"
        state.last_error = getattr(row, "last_error", None)
        state.streamURL = f"/api/cameras/{state.id}/stream"
        self.sources[state.id] = source_obj
        return state

    def remove(self, camera_id: int) -> None:
        worker = self.workers.pop(camera_id, None)
        if worker:
            worker.stop()
        self.sources.pop(camera_id, None)
        self.cameras.pop(camera_id, None)

    def get(self, camera_id: int) -> CameraState | None:
        return self.cameras.get(camera_id)

    def snapshot(self) -> list[dict[str, Any]]:
        return [self._to_public_payload(camera_id, state) for camera_id, state in sorted(self.cameras.items())]

    def _to_public_payload(self, camera_id: int, state: CameraState) -> dict[str, Any]:
        payload = asdict(state)
        payload["id"] = camera_id
        payload["latest_frame"] = state.last_snapshot_b64
        return payload

    def start(self) -> None:
        if self._running:
            return
        self._running = True
        for camera_id, state in list(self.cameras.items()):
            self._ensure_worker(camera_id, state)

    def restart(self, camera_id: int) -> None:
        worker = self.workers.pop(camera_id, None)
        if worker:
            worker.stop()
        state = self.cameras.get(camera_id)
        if state:
            self._ensure_worker(camera_id, state)

    def _ensure_worker(self, camera_id: int, state: CameraState) -> None:
        source = self.sources.get(camera_id)
        if not source:
            return
        worker = CameraWorker(state=state, source=source, on_frame=self._handle_frame)
        self.workers[camera_id] = worker
        thread = threading.Thread(target=worker.run, daemon=True, name=f"camera-worker-{camera_id}")
        thread.start()

    def _handle_frame(self, state: CameraState, frame_bytes: bytes, frame: object) -> None:
        state.last_snapshot_b64 = base64.b64encode(frame_bytes).decode("utf-8")
        # The existing detection pipeline remains owned by backend/services/camera_service.py.
        # This manager only supplies frame transport/runtime state.


camera_manager = CameraManager()

