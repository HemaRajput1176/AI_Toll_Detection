from __future__ import annotations

import base64
import logging
import threading
import time
from dataclasses import dataclass, field
from typing import Callable

import cv2

from .camera_models import CameraState, CameraSource
from .stream_encoder import encode_jpeg

log = logging.getLogger(__name__)


@dataclass
class CameraWorker:
    state: CameraState
    source: CameraSource
    on_frame: Callable[[CameraState, bytes, object], None] | None = None
    on_loop: Callable[[CameraState], None] | None = None
    stop_event: threading.Event = field(default_factory=threading.Event)

    def stop(self) -> None:
        self.stop_event.set()

    def run(self) -> None:
        capture = self.source.open()
        if capture is None:
            self.state.online = False
            self.state.status = "offline"
            self.state.last_error = "Unable to open camera source"
            return

        self._apply_source_metadata(capture)
        started = time.perf_counter()

        try:
            while not self.stop_event.is_set():
                ok, frame = capture.read()
                if not ok or frame is None:
                    if self.source.is_looping():
                        capture.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        if self.on_loop:
                            self.on_loop(self.state)
                        continue
                    self.state.online = False
                    self.state.status = "offline"
                    self.state.last_error = "Stream ended"
                    break

                self.state.online = True
                self.state.status = "online"
                self.state.frameCount += 1
                self.state.uptime = max(0.0, time.perf_counter() - started)
                self.state.lastFrameTime = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

                frame_bytes = encode_jpeg(frame)
                self.state.last_snapshot_b64 = base64.b64encode(frame_bytes).decode("utf-8")
                if self.on_frame:
                    self.on_frame(self.state, frame_bytes, frame)

                time.sleep(1 / max(1.0, self.state.fps or 25.0))
        except Exception as exc:
            log.exception("Camera worker failed for %s", self.state.name)
            self.state.online = False
            self.state.status = "offline"
            self.state.last_error = str(exc)
        finally:
            capture.release()

    def _apply_source_metadata(self, capture: cv2.VideoCapture) -> None:
        width = int(capture.get(cv2.CAP_PROP_FRAME_WIDTH) or 0) or None
        height = int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0) or None
        fps = float(capture.get(cv2.CAP_PROP_FPS) or 0) or None
        self.state.width = width
        self.state.height = height
        self.state.fps = fps
        self.state.resolution = f"{width}x{height}" if width and height else None

