from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Protocol, runtime_checkable
from urllib.parse import urlparse

import cv2


@dataclass(slots=True)
class SourceInfo:
    source: str
    source_type: str
    fps: float | None = None
    width: int | None = None
    height: int | None = None

    @property
    def resolution(self) -> str | None:
        if not self.width or not self.height:
            return None
        return f"{self.width}x{self.height}"


@runtime_checkable
class CameraSource(Protocol):
    source: str

    def open(self) -> cv2.VideoCapture | None: ...
    def is_looping(self) -> bool: ...
    def info(self) -> SourceInfo: ...


@dataclass(slots=True)
class BaseCameraSource:
    source: str
    source_type: str
    _info: SourceInfo = field(init=False)

    def __post_init__(self) -> None:
        self._info = SourceInfo(source=self.source, source_type=self.source_type)

    def is_looping(self) -> bool:
        return False

    def info(self) -> SourceInfo:
        return self._info

    def _measure(self, capture: cv2.VideoCapture) -> SourceInfo:
        fps = float(capture.get(cv2.CAP_PROP_FPS) or 0) or None
        width = int(capture.get(cv2.CAP_PROP_FRAME_WIDTH) or 0) or None
        height = int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0) or None
        self._info = SourceInfo(source=self.source, source_type=self.source_type, fps=fps, width=width, height=height)
        return self._info


@dataclass(slots=True)
class VideoCameraSource(BaseCameraSource):
    def __init__(self, source: str):
        super().__init__(source=source, source_type="video")

    def open(self) -> cv2.VideoCapture | None:
        path = Path(self.source).expanduser().resolve()
        if not path.is_file():
            return None
        capture = cv2.VideoCapture(str(path))
        if not capture.isOpened():
            return None
        self._measure(capture)
        return capture

    def is_looping(self) -> bool:
        return True


@dataclass(slots=True)
class RTSPCameraSource(BaseCameraSource):
    def __init__(self, source: str):
        super().__init__(source=source, source_type="rtsp")

    def open(self) -> cv2.VideoCapture | None:
        capture = cv2.VideoCapture(self.source)
        if not capture.isOpened():
            return None
        self._measure(capture)
        return capture


@dataclass(slots=True)
class USBCameraSource(BaseCameraSource):
    index: int

    def __init__(self, index: int):
        self.index = index
        super().__init__(source=str(index), source_type="usb")

    def open(self) -> cv2.VideoCapture | None:
        capture = cv2.VideoCapture(self.index)
        if not capture.isOpened():
            return None
        self._measure(capture)
        return capture


@dataclass(slots=True)
class ONVIFCameraSource(BaseCameraSource):
    def __init__(self, source: str):
        super().__init__(source=source, source_type="onvif")

    def open(self) -> cv2.VideoCapture | None:
        capture = cv2.VideoCapture(self.source)
        if not capture.isOpened():
            return None
        self._measure(capture)
        return capture


def infer_source(source: str) -> CameraSource:
    parsed = urlparse(source)
    if parsed.scheme in {"rtsp", "rtsps"}:
        return RTSPCameraSource(source)
    if source.isdigit():
        return USBCameraSource(int(source))
    if source.lower().endswith(".mp4") or Path(source).suffix.lower() in {".mp4", ".mov", ".mkv"}:
        return VideoCameraSource(source)
    if parsed.scheme in {"http", "https"} and "onvif" in source.lower():
        return ONVIFCameraSource(source)
    if parsed.scheme in {"http", "https"}:
        return RTSPCameraSource(source)
    return VideoCameraSource(source)


@dataclass(slots=True)
class CameraState:
    id: int
    name: str
    source: str
    source_type: str
    status: str = "offline"
    online: bool = False
    fps: float | None = None
    resolution: str | None = None
    width: int | None = None
    height: int | None = None
    uptime: float = 0.0
    lastFrameTime: str | None = None
    frameCount: int = 0
    vehicleCount: int = 0
    alertCount: int = 0
    fraudCount: int = 0
    recording: bool = False
    aiEnabled: bool = True
    health: int = 0
    motion: bool = False
    streamURL: str | None = None
    location: str | None = None
    lane_number: str | None = None
    last_error: str | None = None
    last_snapshot_b64: str | None = None
    last_event: dict[str, Any] | None = None

