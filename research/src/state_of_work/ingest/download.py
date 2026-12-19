"""Idempotent downloads with a sha256 manifest.

Every file lands in ``data/raw/<source-id>/<filename>`` and is recorded in
``data/raw/manifest.json`` (url, sha256, size, retrievedAt). A file that is
already on disk with the recorded checksum is never downloaded again, unless
``refresh=True``.

Downloaded bytes are untrusted data: this module never executes, imports or
extracts them. See ``archives.py`` for safe reading of zip/7z members.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

import httpx

USER_AGENT = "state-of-work-research/0.1 (Forward; dados abertos)"
CHUNK = 1 << 20
DEFAULT_MAX_BYTES = 2 * 1024**3
_SAFE_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")

# A downloader writes the body of ``url`` into ``dest`` and returns nothing.
Downloader = Callable[[str, Path, int], None]


@dataclass(frozen=True)
class FetchResult:
    source_id: str
    url: str
    path: Path
    sha256: str
    size: int
    retrieved_at: str
    cached: bool


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(CHUNK), b""):
            digest.update(chunk)
    return digest.hexdigest()


class Manifest:
    """JSON file mapping ``<source-id>/<filename>`` to download metadata."""

    def __init__(self, path: Path) -> None:
        self.path = path
        self.entries: dict[str, dict[str, object]] = {}
        if path.exists():
            self.entries = json.loads(path.read_text(encoding="utf-8"))

    def get(self, key: str) -> dict[str, object] | None:
        return self.entries.get(key)

    def record(self, key: str, entry: dict[str, object]) -> None:
        self.entries[key] = entry
        self.save()

    def save(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_suffix(".json.part")
        tmp.write_text(json.dumps(self.entries, indent=2, sort_keys=True), encoding="utf-8")
        os.replace(tmp, self.path)

    def for_source(self, source_id: str) -> dict[str, dict[str, object]]:
        prefix = f"{source_id}/"
        return {k: v for k, v in self.entries.items() if k.startswith(prefix)}


def _http_download(url: str, dest: Path, max_bytes: int) -> None:
    headers = {"User-Agent": USER_AGENT}
    with (
        httpx.stream("GET", url, headers=headers, follow_redirects=True, timeout=120) as resp,
        dest.open("wb") as fh,
    ):
        resp.raise_for_status()
        written = 0
        for chunk in resp.iter_bytes(CHUNK):
            written += len(chunk)
            if written > max_bytes:
                raise ValueError(f"download exceeds {max_bytes} bytes: {url}")
            fh.write(chunk)


def _ftp_download(url: str, dest: Path, max_bytes: int) -> None:
    if not url.startswith("ftp://"):
        raise ValueError(f"not an ftp url: {url}")
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})  # noqa: S310
    with urllib.request.urlopen(req, timeout=300) as resp, dest.open("wb") as fh:  # noqa: S310
        written = 0
        for chunk in iter(lambda: resp.read(CHUNK), b""):
            written += len(chunk)
            if written > max_bytes:
                raise ValueError(f"download exceeds {max_bytes} bytes: {url}")
            fh.write(chunk)


def default_downloader(url: str, dest: Path, max_bytes: int) -> None:
    if url.startswith(("https://", "http://")):
        _http_download(url, dest, max_bytes)
    elif url.startswith("ftp://"):
        _ftp_download(url, dest, max_bytes)
    else:
        raise ValueError(f"unsupported scheme: {url}")


def fetch(
    url: str,
    *,
    source_id: str,
    filename: str,
    raw_dir: Path,
    manifest: Manifest,
    refresh: bool = False,
    downloader: Downloader = default_downloader,
    max_bytes: int = DEFAULT_MAX_BYTES,
) -> FetchResult:
    """Download ``url`` to ``raw_dir/source_id/filename`` unless it is already there."""
    for part in (source_id, filename):
        if not _SAFE_NAME.match(part):
            raise ValueError(f"unsafe path component: {part!r}")
    dest_dir = raw_dir / source_id
    dest = dest_dir / filename
    key = f"{source_id}/{filename}"
    entry = manifest.get(key)
    if dest.exists() and entry and not refresh and sha256_file(dest) == entry["sha256"]:
        return FetchResult(
            source_id=source_id,
            url=str(entry["url"]),
            path=dest,
            sha256=str(entry["sha256"]),
            size=int(str(entry["size"])),
            retrieved_at=str(entry["retrievedAt"]),
            cached=True,
        )

    dest_dir.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_name(dest.name + ".part")
    try:
        downloader(url, tmp, max_bytes)
        digest = sha256_file(tmp)
        size = tmp.stat().st_size
        os.replace(tmp, dest)
    finally:
        tmp.unlink(missing_ok=True)
    retrieved_at = datetime.now(UTC).replace(microsecond=0).isoformat()
    manifest.record(
        key,
        {"url": url, "sha256": digest, "size": size, "retrievedAt": retrieved_at},
    )
    return FetchResult(source_id, url, dest, digest, size, retrieved_at, cached=False)
