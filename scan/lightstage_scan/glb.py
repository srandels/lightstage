"""Read a binary glTF file (`.glb`) into triangles with a colour source.

Only what a scanned mesh needs: triangles, positions, texture coordinates or
vertex colours, and the base colour texture. It is read with numpy and Pillow
alone, so the scan tool needs no 3D library.
"""

from __future__ import annotations

import io
import json
import struct
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

_COMPONENTS = {
    5120: np.int8,
    5121: np.uint8,
    5122: np.int16,
    5123: np.uint16,
    5125: np.uint32,
    5126: np.float32,
}
_WIDTHS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
_TRIANGLES = 4
# Ways of packing a mesh that this reader does not undo.
_PACKED = {"KHR_draco_mesh_compression", "EXT_meshopt_compression"}


class ScanError(Exception):
    """The scan cannot be read or used. The message says what to do."""


@dataclass
class Part:
    """One piece of the mesh: triangles that share a colour source."""

    corners: np.ndarray  # (n, 3, 3) float32: each triangle's corners, in metres
    uv: np.ndarray | None  # (n, 3, 2): where each corner is on the texture
    colours: np.ndarray | None  # (n, 3, 3) 0 to 1: a colour at each corner
    texture: np.ndarray | None  # (h, w, 3) uint8
    tint: np.ndarray  # (3,) 0 to 1: multiplies the colour
    glow: np.ndarray  # (3,) 0 to 1: added light (emissive)


def read_glb(path: str | Path) -> list[Part]:
    """The parts of the mesh in a `.glb` file, in the file's own axes."""
    data = Path(path).read_bytes()
    if len(data) < 20 or data[:4] != b"glTF":
        raise ScanError(f"{path} is not a .glb file")
    version, length = struct.unpack_from("<II", data, 4)
    if version != 2:
        raise ScanError(f"{path} is glTF version {version}; only version 2 is read")
    doc: dict[str, Any] | None = None
    binary = b""
    at = 12
    while at + 8 <= min(length, len(data)):
        size, kind = struct.unpack_from("<I4s", data, at)
        body = data[at + 8 : at + 8 + size]
        if kind == b"JSON":
            doc = json.loads(body)
        elif kind == b"BIN\x00":
            binary = body
        at += 8 + size + (-size % 4)
    if doc is None:
        raise ScanError(f"{path} has no scene description in it")
    packed = _PACKED & set(doc.get("extensionsRequired") or [])
    if packed:
        raise ScanError(
            f"{path} is compressed ({', '.join(sorted(packed))}), which this tool "
            "does not unpack. Export it again without mesh compression."
        )
    return _Reader(doc, binary, Path(path)).parts()


class _Reader:
    def __init__(self, doc: dict[str, Any], binary: bytes, path: Path) -> None:
        self.doc = doc
        self.binary = binary
        self.path = path
        self._textures: dict[int, np.ndarray | None] = {}

    def parts(self) -> list[Part]:
        doc = self.doc
        nodes = doc.get("nodes") or []
        scenes = doc.get("scenes") or []
        roots = (
            scenes[doc.get("scene", 0)].get("nodes", [])
            if scenes
            else list(range(len(nodes)))
        )
        found: list[Part] = []
        todo = [(index, np.eye(4)) for index in roots]
        seen = 0
        while todo:
            index, above = todo.pop()
            seen += 1
            if seen > 100_000:
                raise ScanError(f"{self.path} has nodes that contain themselves")
            node = nodes[index]
            here = above @ _transform(node)
            if "mesh" in node:
                for primitive in doc["meshes"][node["mesh"]].get("primitives", []):
                    part = self._part(primitive, here)
                    if part is not None:
                        found.append(part)
            todo.extend((child, here) for child in node.get("children") or [])
        if not found:
            raise ScanError(f"{self.path} has no triangles in it")
        return found

    def _part(self, primitive: dict[str, Any], here: np.ndarray) -> Part | None:
        if primitive.get("mode", _TRIANGLES) != _TRIANGLES:
            return None
        attributes = primitive.get("attributes") or {}
        if "POSITION" not in attributes:
            return None
        if _PACKED & set(primitive.get("extensions") or {}):
            raise ScanError(f"{self.path} is compressed; export it without that")
        points = self._accessor(attributes["POSITION"]).astype(np.float64)
        points = points @ here[:3, :3].T + here[:3, 3]
        if "indices" in primitive:
            order = self._accessor(primitive["indices"]).astype(np.int64).ravel()
        else:
            order = np.arange(len(points))
        order = order[: len(order) // 3 * 3].reshape(-1, 3)
        if not len(order):
            return None
        uv = colours = None
        if "TEXCOORD_0" in attributes:
            uv = self._accessor(attributes["TEXCOORD_0"]).astype(np.float32)[order]
        if "COLOR_0" in attributes:
            colours = self._accessor(attributes["COLOR_0"]).astype(np.float32)
            colours = colours[:, :3][order]
        material = {}
        if "material" in primitive:
            material = (self.doc.get("materials") or [])[primitive["material"]]
        surface = material.get("pbrMetallicRoughness") or {}
        texture = None
        if uv is not None and "baseColorTexture" in surface:
            texture = self._texture(surface["baseColorTexture"]["index"])
        tint = np.array((surface.get("baseColorFactor") or [1, 1, 1, 1])[:3], float)
        glow = np.array(material.get("emissiveFactor") or [0, 0, 0], float)
        return Part(
            corners=points[order].astype(np.float32),
            uv=uv if texture is not None else None,
            colours=colours,
            texture=texture,
            tint=tint,
            glow=glow,
        )

    def _accessor(self, index: int) -> np.ndarray:
        accessor = self.doc["accessors"][index]
        if "sparse" in accessor:
            raise ScanError(f"{self.path} uses sparse data, which is not read")
        kind = _COMPONENTS[accessor["componentType"]]
        width = _WIDTHS[accessor["type"]]
        count = accessor["count"]
        if "bufferView" not in accessor:
            return np.zeros((count, width), kind)
        view = self.doc["bufferViews"][accessor["bufferView"]]
        if view.get("buffer", 0) != 0 or "uri" in self.doc["buffers"][0]:
            raise ScanError(
                f"{self.path} keeps its data in other files; export one .glb file"
            )
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        size = np.dtype(kind).itemsize * width
        stride = view.get("byteStride") or size
        if stride == size:
            values = np.frombuffer(self.binary, kind, count * width, start)
            values = values.reshape(count, width)
        else:
            raw = np.frombuffer(
                self.binary, np.uint8, (count - 1) * stride + size, start
            )
            rows = np.lib.stride_tricks.as_strided(
                raw, (count, size), (stride, 1), writeable=False
            )
            values = np.ascontiguousarray(rows).view(kind).reshape(count, width)
        if accessor.get("normalized") and kind is not np.float32:
            values = values.astype(np.float32) / np.iinfo(kind).max
        return values

    def _texture(self, index: int) -> np.ndarray | None:
        if index not in self._textures:
            texture = self.doc["textures"][index]
            source = texture.get("source")
            image = None
            if source is not None:
                entry = self.doc["images"][source]
                if "bufferView" in entry:
                    view = self.doc["bufferViews"][entry["bufferView"]]
                    start = view.get("byteOffset", 0)
                    raw = self.binary[start : start + view["byteLength"]]
                    try:
                        with Image.open(io.BytesIO(raw)) as opened:
                            image = np.asarray(opened.convert("RGB"))
                    except OSError as error:
                        raise ScanError(
                            f"{self.path} has a texture that cannot be read: {error}"
                        ) from error
            self._textures[index] = image
        return self._textures[index]


def _transform(node: dict[str, Any]) -> np.ndarray:
    """A node's own placement as a 4 by 4 matrix."""
    if "matrix" in node:
        return np.array(node["matrix"], float).reshape(4, 4).T
    matrix = np.eye(4)
    x, y, z, w = node.get("rotation") or (0, 0, 0, 1)
    matrix[:3, :3] = [
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ]
    matrix[:3, :3] *= np.array(node.get("scale") or (1, 1, 1), float)
    matrix[:3, 3] = node.get("translation") or (0, 0, 0)
    return matrix
