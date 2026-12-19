"""Safe reading of members from downloaded (untrusted) archives.

Rules:
- members are addressed by exact name and must match an allow-list pattern;
- names with path separators or ``..`` are rejected (no zip-slip);
- uncompressed size and compression ratio are bounded (no zip bombs);
- zip members are read into memory, never extracted;
- 7z members are extracted only into a new, empty directory.
"""

from __future__ import annotations

import re
import zipfile
from pathlib import Path

import py7zr

MAX_MEMBER_BYTES = 1024**3
MAX_RATIO = 200


def _check_name(name: str, pattern: re.Pattern[str]) -> None:
    if "/" in name or "\\" in name or ".." in name:
        raise ValueError(f"unsafe archive member name: {name!r}")
    if not pattern.fullmatch(name):
        raise ValueError(f"unexpected archive member: {name!r}")


def zip_members(zip_path: Path) -> list[str]:
    with zipfile.ZipFile(zip_path) as zf:
        return zf.namelist()


def read_zip_member(
    zip_path: Path,
    name: str,
    pattern: re.Pattern[str],
    max_bytes: int = MAX_MEMBER_BYTES,
) -> bytes:
    """Return the bytes of one member of ``zip_path``, after safety checks."""
    _check_name(name, pattern)
    with zipfile.ZipFile(zip_path) as zf:
        info = zf.getinfo(name)
        if info.file_size > max_bytes:
            raise ValueError(f"member too large: {name} ({info.file_size} bytes)")
        if info.compress_size and info.file_size / info.compress_size > MAX_RATIO:
            raise ValueError(f"suspicious compression ratio: {name}")
        data = zf.read(info)
    if len(data) != info.file_size:
        raise ValueError(f"size mismatch reading {name}")
    return data


def extract_7z_member(
    archive: Path,
    dest_dir: Path,
    pattern: re.Pattern[str],
    max_bytes: int = 4 * MAX_MEMBER_BYTES,
) -> Path:
    """Extract the single member of ``archive`` that matches ``pattern`` into ``dest_dir``.

    ``dest_dir`` must not exist yet or be empty, so extracted files never mix
    with anything else.
    """
    if dest_dir.exists() and any(dest_dir.iterdir()):
        raise ValueError(f"destination must be new and empty: {dest_dir}")
    dest_dir.mkdir(parents=True, exist_ok=True)
    with py7zr.SevenZipFile(archive, mode="r") as z:
        infos = [i for i in z.list() if not i.is_directory]
        matches = [i for i in infos if pattern.fullmatch(i.filename)]
        if len(matches) != 1:
            names = [i.filename for i in infos]
            raise ValueError(f"expected one member matching {pattern.pattern}, got {names}")
        member = matches[0]
        _check_name(member.filename, pattern)
        if member.uncompressed > max_bytes:
            raise ValueError(f"member too large: {member.filename}")
        z.extract(path=dest_dir, targets=[member.filename])
    out = dest_dir / member.filename
    if not out.is_file() or out.resolve().parent != dest_dir.resolve():
        raise ValueError(f"extraction did not produce {out}")
    return out
