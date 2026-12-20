"""Zero-local-storage GRID telemetry streamer.

Streams CSV tables and zstd-compressed JSONL feeds in memory over HTTPS directly
from Cloud9's official starter repository (or from a local clone when STL_DATA_DIR
is explicitly configured). Never persists raw GRID data files to disk.
"""

from __future__ import annotations

import csv
import io
import json
import os
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import httpx
import zstandard as zstd

DEFAULT_REMOTE_BASE_URL = (
    "https://raw.githubusercontent.com/cloud9esports/stl-hackathon-2026-grid-starter/main"
)


class _HttpxByteStream(io.RawIOBase):
    """Adapts an httpx streaming response into a readable binary stream for zstandard."""

    def __init__(self, response: httpx.Response, chunk_size: int = 65536) -> None:
        self._iter = response.iter_bytes(chunk_size=chunk_size)
        self._buf = bytearray()

    def readable(self) -> bool:
        return True

    def readinto(self, b: bytearray | memoryview) -> int:  # type: ignore[override]
        while not self._buf:
            try:
                chunk = next(self._iter)
                if chunk:
                    self._buf.extend(chunk)
            except StopIteration:
                return 0
        n = min(len(b), len(self._buf))
        b[:n] = self._buf[:n]
        del self._buf[:n]
        return n


class GridStreamer:
    """In-memory reader for Cloud9's GRID hackathon starter dataset."""

    def __init__(
        self,
        data_dir: str | Path | None = None,
        remote_base_url: str = DEFAULT_REMOTE_BASE_URL,
        timeout: float = 60.0,
    ) -> None:
        env_dir = data_dir or os.environ.get("STL_DATA_DIR")
        self.local_dir: Path | None = Path(env_dir) if env_dir else None
        if self.local_dir is not None and not self.local_dir.exists():
            self.local_dir = None
        self.remote_base_url = remote_base_url.rstrip("/")
        self.timeout = timeout

    @property
    def mode(self) -> str:
        return "local" if self.local_dir is not None else "remote"

    def _url(self, rel_path: str) -> str:
        clean = rel_path.lstrip("/")
        return f"{self.remote_base_url}/{clean}"

    def read_text(self, rel_path: str) -> str:
        """Read a UTF-8 text file in memory from local STL_DATA_DIR or HTTPS."""
        if self.local_dir is not None:
            return (self.local_dir / rel_path).read_text(encoding="utf-8")

        with httpx.Client(timeout=self.timeout, follow_redirects=True) as client:
            resp = client.get(self._url(rel_path))
            resp.raise_for_status()
            return resp.text

    def read_csv(self, rel_path: str) -> list[dict[str, str]]:
        """Parse a CSV file into a list of dicts in memory without touching disk."""
        text = self.read_text(rel_path)
        reader = csv.DictReader(io.StringIO(text))
        return list(reader)

    def stream_jsonl_zst(self, rel_path: str) -> Iterator[dict[str, Any]]:
        """Stream a .jsonl.zst file line-by-line in memory, yielding parsed JSON objects."""
        dctx = zstd.ZstdDecompressor()

        if self.local_dir is not None:
            file_path = self.local_dir / rel_path
            with file_path.open("rb") as raw_f:
                with dctx.stream_reader(raw_f) as zf:
                    text_stream = io.TextIOWrapper(zf, encoding="utf-8")
                    for line in text_stream:
                        line = line.strip()
                        if line:
                            yield json.loads(line)
            return

        with httpx.Client(timeout=self.timeout, follow_redirects=True) as client:
            with client.stream("GET", self._url(rel_path)) as resp:
                resp.raise_for_status()
                byte_stream = _HttpxByteStream(resp)
                with dctx.stream_reader(byte_stream) as zf:
                    text_stream = io.TextIOWrapper(zf, encoding="utf-8")
                    for line in text_stream:
                        line = line.strip()
                        if line:
                            yield json.loads(line)
