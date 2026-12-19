"""Raw downloads → Parquet staging tables in ``data/staging``.

Each staging table records the sha256 of the raw files it came from
(``_state.json``); when the inputs did not change, the table is not rebuilt.
"""

from __future__ import annotations

import json
import shutil
from collections.abc import Callable, Iterable
from pathlib import Path

import duckdb
import pyarrow as pa
import pyarrow.parquet as pq

from state_of_work.config import Paths
from state_of_work.ingest.archives import extract_7z_member
from state_of_work.ingest.catalog import CAGED_YEAR, RAIS_YEAR
from state_of_work.ingest.download import sha256_file
from state_of_work.transform import cvm, public

STAGING_TABLES = (
    "companies",
    "filings",
    "accounts",
    "auditor_reports",
    "selic",
    "caged_contabil",
    "rais_estab_contabil",
)


class _State:
    def __init__(self, path: Path) -> None:
        self.path = path
        self.data: dict[str, list[str]] = (
            json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        )

    def fresh(self, table: str, out: Path, digests: list[str]) -> bool:
        return out.exists() and self.data.get(table) == digests

    def mark(self, table: str, digests: list[str]) -> None:
        self.data[table] = digests
        self.path.write_text(json.dumps(self.data, indent=2), encoding="utf-8")


def _digests(files: Iterable[Path]) -> list[str]:
    return [f"{f.name}:{sha256_file(f)}" for f in files]


def _write(table: pa.Table, out: Path) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_name(out.name + ".part")
    pq.write_table(table, tmp, compression="zstd")
    tmp.replace(out)


def _stage(
    name: str,
    inputs: list[Path],
    build: Callable[[], pa.Table],
    paths: Paths,
    state: _State,
    log: Callable[[str], None],
) -> None:
    out = paths.staging / f"{name}.parquet"
    missing = [p for p in inputs if not p.exists()]
    if missing:
        raise FileNotFoundError(f"{name}: raw files missing: {[str(m) for m in missing]}")
    digests = _digests(inputs)
    if state.fresh(name, out, digests):
        log(f"[staging] {name}: em dia")
        return
    table = build()
    _write(table, out)
    state.mark(name, digests)
    log(f"[staging] {name}: {table.num_rows:,} linhas")


def _concat(tables: list[pa.Table]) -> pa.Table:
    return pa.concat_tables(tables, promote_options="default")


def stage_all(paths: Paths, years: Iterable[int], log: Callable[[str], None] = print) -> None:
    years = list(years)
    paths.staging.mkdir(parents=True, exist_ok=True)
    state = _State(paths.staging / "_state.json")
    con = duckdb.connect()
    con.sql("SET enable_progress_bar = false")
    raw = paths.raw

    dfp = [raw / "cvm-dfp" / f"dfp_cia_aberta_{y}.zip" for y in years]
    itr = [raw / "cvm-itr" / f"itr_cia_aberta_{y}.zip" for y in years if y >= 2011]
    cad = raw / "cvm-cad" / "cad_cia_aberta.csv"

    def companies() -> pa.Table:
        data = cad.read_bytes()
        return cvm.companies_table(con, cvm.read_cvm_csv(data, cvm.CAD_COLUMNS))

    def filings() -> pa.Table:
        parts = []
        for doc, zips in (("DFP", dfp), ("ITR", itr)):
            for z in zips:
                name = z.name.replace(".zip", ".csv")
                parts.append(cvm.filings_table(con, cvm.read_cvm_csv(cvm.member(z, name)), doc))
        return _concat(parts)

    def accounts() -> pa.Table:
        parts = []
        for z in dfp:
            year = z.stem.rsplit("_", 1)[1]
            for statement in cvm.ACCOUNTS:
                for kind in ("con", "ind"):
                    name = f"dfp_cia_aberta_{statement}_{kind}_{year}.csv"
                    tbl = cvm.read_cvm_csv(cvm.member(z, name))
                    parts.append(cvm.accounts_table(con, tbl, statement, kind == "con"))
        return _concat(parts)

    def auditor_reports() -> pa.Table:
        parts = []
        stats = cvm.CsvReadStats()
        for z in dfp:
            year = z.stem.rsplit("_", 1)[1]
            data = cvm.member(z, f"dfp_cia_aberta_parecer_{year}.csv")
            parts.append(cvm.auditor_reports_table(con, cvm.read_cvm_csv(data, stats=stats)))
        if stats.skipped_rows:
            log(f"[staging] auditor_reports: {stats.skipped_rows} linhas malformadas ignoradas")
        return _concat(parts)

    selic_json = sorted((raw / "bcb-sgs-4189").glob("selic_4189_*.json"))
    caged = sorted((raw / "mte-novo-caged").glob(f"CAGEDMOV{CAGED_YEAR}??.7z"))
    rais = raw / "mte-rais-estab" / f"RAIS_ESTAB_PUB_{RAIS_YEAR}.7z"

    def selic() -> pa.Table:
        return public.selic_table(selic_json[-1])

    def from_7z(archive: Path, pattern, reader) -> pa.Table:
        workdir = paths.scratch / archive.stem
        shutil.rmtree(workdir, ignore_errors=True)
        try:
            txt = extract_7z_member(archive, workdir, pattern)
            return reader(con, txt)
        finally:
            shutil.rmtree(workdir, ignore_errors=True)

    def caged_contabil() -> pa.Table:
        return _concat([from_7z(a, public.CAGED_MEMBER, public.caged_table) for a in caged])

    def rais_estab() -> pa.Table:
        return from_7z(rais, public.RAIS_ESTAB_MEMBER, public.rais_estab_table)

    _stage("companies", [cad], companies, paths, state, log)
    _stage("filings", dfp + itr, filings, paths, state, log)
    _stage("accounts", dfp, accounts, paths, state, log)
    _stage("auditor_reports", dfp, auditor_reports, paths, state, log)
    _stage("selic", selic_json[-1:], selic, paths, state, log)
    if not caged:
        raise FileNotFoundError("no Novo CAGED files; run `sow fetch` first")
    _stage("caged_contabil", caged, caged_contabil, paths, state, log)
    _stage("rais_estab_contabil", [rais], rais_estab, paths, state, log)
