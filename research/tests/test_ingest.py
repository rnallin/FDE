from __future__ import annotations

import io
import re
import zipfile
from pathlib import Path

import py7zr
import pytest

from state_of_work.ingest.archives import extract_7z_member, read_zip_member
from state_of_work.ingest.catalog import RemoteFile, all_files, fetch_all
from state_of_work.ingest.download import Manifest, default_downloader, fetch, sha256_file

CSV = re.compile(r"[a-z_]+\.csv")


class FakeDownloader:
    def __init__(self, body: bytes = b"abc") -> None:
        self.body = body
        self.calls = 0

    def __call__(self, url: str, dest: Path, max_bytes: int) -> None:
        self.calls += 1
        dest.write_bytes(self.body)


def _fetch(tmp_path: Path, dl: FakeDownloader, **kw: object):
    return fetch(
        "https://example.invalid/a.zip",
        source_id="src",
        filename=str(kw.pop("filename", "a.zip")),
        raw_dir=tmp_path,
        manifest=Manifest(tmp_path / "manifest.json"),
        downloader=dl,
        **kw,
    )


def test_fetch_is_idempotent_and_records_the_checksum(tmp_path: Path) -> None:
    dl = FakeDownloader()
    first = _fetch(tmp_path, dl)
    second = _fetch(tmp_path, dl)
    assert (first.cached, second.cached, dl.calls) == (False, True, 1)
    entry = Manifest(tmp_path / "manifest.json").get("src/a.zip")
    assert entry is not None
    assert entry["sha256"] == sha256_file(tmp_path / "src" / "a.zip") == second.sha256


def test_fetch_downloads_again_when_the_file_was_tampered_with(tmp_path: Path) -> None:
    dl = FakeDownloader()
    _fetch(tmp_path, dl)
    (tmp_path / "src" / "a.zip").write_bytes(b"tampered")
    assert _fetch(tmp_path, dl).cached is False
    assert (tmp_path / "src" / "a.zip").read_bytes() == b"abc"


def test_fetch_refresh_ignores_the_cache(tmp_path: Path) -> None:
    dl = FakeDownloader()
    _fetch(tmp_path, dl)
    _fetch(tmp_path, dl, refresh=True)
    assert dl.calls == 2


def test_failed_download_leaves_nothing_behind(tmp_path: Path) -> None:
    def broken(url: str, dest: Path, max_bytes: int) -> None:
        dest.write_bytes(b"half")
        raise OSError("connection lost")

    with pytest.raises(OSError, match="connection lost"):
        _fetch(tmp_path, broken)  # type: ignore[arg-type]
    assert list((tmp_path / "src").iterdir()) == []
    assert Manifest(tmp_path / "manifest.json").entries == {}


@pytest.mark.parametrize("name", ["../a.zip", "a/b.zip", ".hidden", ""])
def test_fetch_rejects_unsafe_names(tmp_path: Path, name: str) -> None:
    with pytest.raises(ValueError, match="unsafe path component"):
        _fetch(tmp_path, FakeDownloader(), filename=name)


def test_default_downloader_rejects_other_schemes(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="unsupported scheme"):
        default_downloader("file:///etc/hosts", tmp_path / "x", 10)


def test_catalog_has_no_itr_before_2011_and_fetches_each_file_once(tmp_path: Path) -> None:
    from state_of_work.config import Paths

    files = all_files([2010, 2011])
    assert [f.filename for f in files if f.source_id == "cvm-itr"] == ["itr_cia_aberta_2011.zip"]
    assert len({(f.source_id, f.filename) for f in files}) == len(files)
    dl = FakeDownloader()
    one = [RemoteFile("cvm-cad", "https://example.invalid/c.csv", "c.csv")]
    paths = Paths.at(tmp_path)
    fetch_all(paths, one, downloader=dl, log=lambda _m: None)
    fetch_all(paths, one, downloader=dl, log=lambda _m: None)
    assert dl.calls == 1


def _zip(path: Path, members: dict[str, bytes], method: int = zipfile.ZIP_STORED) -> Path:
    with zipfile.ZipFile(path, "w", method) as z:
        for name, data in members.items():
            z.writestr(name, data)
    return path


def test_zip_member_is_read_by_exact_allowed_name(tmp_path: Path) -> None:
    z = _zip(tmp_path / "a.zip", {"ok.csv": b"1;2", "evil.py": b"boom"})
    assert read_zip_member(z, "ok.csv", CSV) == b"1;2"
    with pytest.raises(ValueError, match="unexpected archive member"):
        read_zip_member(z, "evil.py", CSV)


def test_zip_slip_size_and_ratio_are_rejected(tmp_path: Path) -> None:
    z = _zip(tmp_path / "a.zip", {"../x.csv": b"1", "big.csv": b"0" * 100})
    with pytest.raises(ValueError, match="unsafe archive member"):
        read_zip_member(z, "../x.csv", CSV)
    with pytest.raises(ValueError, match="too large"):
        read_zip_member(z, "big.csv", CSV, max_bytes=10)
    bomb = _zip(tmp_path / "b.zip", {"bomb.csv": b"0" * 5_000_000}, zipfile.ZIP_DEFLATED)
    with pytest.raises(ValueError, match="compression ratio"):
        read_zip_member(bomb, "bomb.csv", CSV)


def test_7z_extracts_one_allowed_member_into_an_empty_directory(tmp_path: Path) -> None:
    archive = tmp_path / "a.7z"
    with py7zr.SevenZipFile(archive, "w") as z:
        z.writef(io.BytesIO(b"data"), "ok.csv")
        z.writef(io.BytesIO(b"import os"), "json.py")
    out = extract_7z_member(archive, tmp_path / "new", CSV)
    assert out.read_bytes() == b"data"
    assert [p.name for p in (tmp_path / "new").iterdir()] == ["ok.csv"]
    with pytest.raises(ValueError, match="new and empty"):
        extract_7z_member(archive, tmp_path / "new", CSV)
    with pytest.raises(ValueError, match="expected one member"):
        extract_7z_member(archive, tmp_path / "other", re.compile(r"nope"))
