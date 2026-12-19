"""Which files to download for each source, and the loop that fetches them."""

from __future__ import annotations

from collections.abc import Iterable, Iterator
from dataclasses import dataclass

from state_of_work.config import FIRST_YEAR, LAST_YEAR, Paths
from state_of_work.ingest.download import (
    Downloader,
    FetchResult,
    Manifest,
    default_downloader,
    fetch,
)

CVM_BASE = "https://dados.cvm.gov.br/dados/CIA_ABERTA"
MTE_FTP = "ftp://ftp.mtps.gov.br/pdet/microdados"
CAGED_YEAR = 2025
RAIS_YEAR = 2025


@dataclass(frozen=True)
class RemoteFile:
    source_id: str
    url: str
    filename: str


def dfp_files(years: Iterable[int]) -> Iterator[RemoteFile]:
    for y in years:
        name = f"dfp_cia_aberta_{y}.zip"
        yield RemoteFile("cvm-dfp", f"{CVM_BASE}/DOC/DFP/DADOS/{name}", name)


def itr_files(years: Iterable[int]) -> Iterator[RemoteFile]:
    for y in years:
        if y < 2011:  # the CVM repository starts ITR in 2011
            continue
        name = f"itr_cia_aberta_{y}.zip"
        yield RemoteFile("cvm-itr", f"{CVM_BASE}/DOC/ITR/DADOS/{name}", name)


def cad_files() -> Iterator[RemoteFile]:
    yield RemoteFile("cvm-cad", f"{CVM_BASE}/CAD/DADOS/cad_cia_aberta.csv", "cad_cia_aberta.csv")


def selic_files(first: int = FIRST_YEAR, last: int = LAST_YEAR) -> Iterator[RemoteFile]:
    url = (
        "https://api.bcb.gov.br/dados/serie/bcdata.sgs.4189/dados?formato=json"
        f"&dataInicial=01/01/{first}&dataFinal=31/12/{last}"
    )
    yield RemoteFile("bcb-sgs-4189", url, f"selic_4189_{first}_{last}.json")


def caged_files(
    year: int = CAGED_YEAR, months: Iterable[int] = range(1, 13)
) -> Iterator[RemoteFile]:
    for m in months:
        ym = f"{year}{m:02d}"
        name = f"CAGEDMOV{ym}.7z"
        yield RemoteFile("mte-novo-caged", f"{MTE_FTP}/NOVO%20CAGED/{year}/{ym}/{name}", name)


def rais_files(year: int = RAIS_YEAR) -> Iterator[RemoteFile]:
    yield RemoteFile(
        "mte-rais-estab",
        f"{MTE_FTP}/RAIS/{year}/RAIS_ESTAB_PUB.7z",
        f"RAIS_ESTAB_PUB_{year}.7z",
    )


def all_files(years: Iterable[int] = range(FIRST_YEAR, LAST_YEAR + 1)) -> list[RemoteFile]:
    years = list(years)
    return [
        *cad_files(),
        *selic_files(),
        *dfp_files(years),
        *itr_files(years),
        *rais_files(),
        *caged_files(),
    ]


def fetch_all(
    paths: Paths,
    files: Iterable[RemoteFile],
    *,
    refresh: bool = False,
    downloader: Downloader = default_downloader,
    log=print,
) -> list[FetchResult]:
    manifest = Manifest(paths.manifest)
    results = []
    for f in files:
        res = fetch(
            f.url,
            source_id=f.source_id,
            filename=f.filename,
            raw_dir=paths.raw,
            manifest=manifest,
            refresh=refresh,
            downloader=downloader,
        )
        state = "cache" if res.cached else "baixado"
        log(
            f"[{state}] {f.source_id}/{f.filename} {res.size / 1e6:.1f} MB sha256={res.sha256[:12]}"
        )
        results.append(res)
    return results
