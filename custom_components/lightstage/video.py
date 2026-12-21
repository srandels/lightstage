"""Frames out of a video file, for the camera decoder.

Uses PyAV, which Home Assistant's own stream part brings on an ordinary
install. It is asked for only when a video arrives, so Lightstage starts
without it.

A video of a room is home data. Whoever calls this deletes the file when
the reading is done.
"""

from __future__ import annotations

import io
from typing import Any

import numpy as np

from .camera import CameraError, shrink

# Frames a second handed to the decoder, and the longest video read.
RATE = 10.0
LONGEST = 180.0
STILL_SIDE = 960


def _av() -> Any:
    try:
        import av
    except ImportError as error:
        raise CameraError(
            "this Home Assistant cannot read video: the `av` library, which "
            "its `stream` part brings, is not here"
        ) from error
    return av


def _upright(picture: np.ndarray, frame: Any) -> np.ndarray:
    """Turn a frame the way the phone was held, where the file says."""
    turn = int(getattr(frame, "rotation", 0) or 0)
    return np.rot90(picture, k=(turn // 90) % 4) if turn % 90 == 0 else picture


def read_video(path: str) -> tuple[list[np.ndarray], list[float]]:
    """Small brightness frames of a video and when each was taken.

    Runs for a while: call it off the event loop.
    """
    av = _av()
    frames: list[np.ndarray] = []
    times: list[float] = []
    try:
        with av.open(path) as container:
            if not container.streams.video:
                raise CameraError("the file has no video in it")
            stream = container.streams.video[0]
            first: float | None = None
            for count, frame in enumerate(container.decode(stream)):
                at = frame.time
                if at is None:
                    at = count / float(stream.average_rate or 30)
                if first is None:
                    first = at
                at -= first
                if at > LONGEST:
                    break
                if times and at < times[-1] + 1 / RATE - 1e-3:
                    continue
                frames.append(shrink(_upright(frame.to_ndarray(format="gray"), frame)))
                times.append(float(at))
    except CameraError:
        raise
    except Exception as error:  # PyAV raises its own family of errors
        raise CameraError(f"the file could not be read as a video: {error}") from error
    if len(frames) < 2:
        raise CameraError("the video has no frames to read")
    return frames, times


def still(path: str, at: float) -> bytes | None:
    """One frame of the video as a JPEG, the first at or after `at` seconds."""
    av = _av()
    try:
        with av.open(path) as container:
            stream = container.streams.video[0]
            first: float | None = None
            for count, frame in enumerate(container.decode(stream)):
                when = frame.time
                if when is None:
                    when = count / float(stream.average_rate or 30)
                if first is None:
                    first = when
                if when - first < at:
                    continue
                image = frame.to_image()
                turn = int(getattr(frame, "rotation", 0) or 0)
                if turn % 360:
                    image = image.rotate(turn, expand=True)
                image.thumbnail((STILL_SIDE, STILL_SIDE))
                out = io.BytesIO()
                image.convert("RGB").save(out, "JPEG", quality=80)
                return out.getvalue()
    except Exception:
        return None
    return None
