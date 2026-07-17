from __future__ import annotations

from typing import Iterator

import cv2
import numpy as np


def encode_jpeg(frame: np.ndarray, quality: int = 85) -> bytes:
    params = [int(cv2.IMWRITE_JPEG_QUALITY), max(10, min(95, int(quality)))]
    ok, buf = cv2.imencode(".jpg", frame, params)
    if not ok:
        raise ValueError("Failed to encode frame as JPEG")
    return buf.tobytes()


def multipart_frame(frame_bytes: bytes, boundary: str = "frame") -> bytes:
    return (
        f"--{boundary}\r\n"
        "Content-Type: image/jpeg\r\n"
        f"Content-Length: {len(frame_bytes)}\r\n\r\n"
    ).encode("utf-8") + frame_bytes + b"\r\n"


def mjpeg_stream(frames: Iterator[bytes], boundary: str = "frame") -> Iterator[bytes]:
    for frame in frames:
        yield multipart_frame(frame, boundary=boundary)

