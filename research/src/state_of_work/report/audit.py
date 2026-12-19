"""Conference appendix: recompute report numbers straight from the raw CVM files.

Independent of the DuckDB pipeline: standard-library ``zipfile`` + ``csv`` +
``statistics`` over the downloaded ZIPs (still read with the safe member
reader). Only shared *constants* (account codes, sector lists, thresholds)
are reused; the logic is written again here on purpose.
"""

from __future__ import annotations

import csv
import io
import statistics
from collections import defaultdict
from dataclasses import dataclass
from datetime import date
from pathlib import Path

from state_of_work.analysis.warehouse import FINANCIAL_SECTORS, MIN_REVENUE_BRL, SECTOR_ALIASES
from state_of_work.transform.cvm import member

TOLERANCE = 1e-6


@dataclass(frozen=True)
class Check:
    label: str
    source: str
    recomputed: float
    pipeline: float

    @property
    def ok(self) -> bool:
        return abs(self.recomputed - self.pipeline) <= TOLERANCE * max(1.0, abs(self.pipeline))


def _rows(data: bytes) -> csv.DictReader:
    return csv.DictReader(io.StringIO(data.decode("latin-1"), newline=""), delimiter=";")


def _p50(values: list[float]) -> float:
    # 'inclusive' quantiles = linear interpolation, same as DuckDB quantile_cont
    return statistics.quantiles(values, n=4, method="inclusive")[1]


def _sector(raw: str | None) -> str:
    if not raw or not raw.strip():
        return "Não informado"
    s = raw.strip()
    for prefix in (
        "Emp. Adm. Part. - ",
        "Emp. Adm. Part.- ",
        "Emp. Adm. Part.-",
        "Emp. Adm. Part. -",
    ):
        if s.startswith(prefix):
            s = s[len(prefix) :].strip()
            break
    return SECTOR_ALIASES.get(s, s)


def _nonfinancial(cad_csv: Path) -> set[str]:
    best: dict[str, tuple[bool, str, str]] = {}
    for r in _rows(cad_csv.read_bytes()):
        key = (r["SIT"] == "ATIVO", r["DT_REG"] or "")
        prev = best.get(r["CNPJ_CIA"])
        if prev is None or key > prev[:2]:
            best[r["CNPJ_CIA"]] = (*key, r["SETOR_ATIV"])
    return {cnpj for cnpj, (_, _, setor) in best.items() if _sector(setor) not in FINANCIAL_SECTORS}


def _company_year(dfp_zip: Path, year: int, nonfin: set[str]) -> list[dict[str, float]]:
    """Revenue, receivables and G&A per company for one DFP year, same rules as the pipeline."""
    wanted = {"1.01.03", "1.01.03.01", "3.01", "3.04.02"}
    vals: dict[tuple[str, str, str], dict[str, tuple[str, float, str, str]]] = defaultdict(dict)
    has_con_dre: set[tuple[str, str]] = set()
    for stmt in ("BPA", "DRE"):
        for kind in ("con", "ind"):
            name = f"dfp_cia_aberta_{stmt}_{kind}_{year}.csv"
            for r in _rows(member(dfp_zip, name)):
                if r["ORDEM_EXERC"] != "ÚLTIMO" or r["CD_CONTA"] not in wanted:
                    continue
                scale = {"MIL": 1000.0, "UNIDADE": 1.0}[r["ESCALA_MOEDA"]]
                key = (r["CNPJ_CIA"], r["DT_REFER"], kind)
                vals[key][r["CD_CONTA"]] = (
                    r["DS_CONTA"],
                    float(r["VL_CONTA"]) * scale,
                    r.get("DT_INI_EXERC", ""),
                    r["DT_FIM_EXERC"],
                )
                if stmt == "DRE" and kind == "con":
                    has_con_dre.add((r["CNPJ_CIA"], r["DT_REFER"]))
    latest: dict[str, str] = {}
    for cnpj, dt, _ in vals:
        if date.fromisoformat(dt).year == year and dt > latest.get(cnpj, ""):
            latest[cnpj] = dt
    out = []
    for cnpj, dt in latest.items():
        kind = "con" if (cnpj, dt) in has_con_dre else "ind"
        v = vals.get((cnpj, dt, kind), {})
        if cnpj not in nonfin or "3.01" not in v or "1.01.03" not in v:
            continue
        ds_rev, revenue, ini, fim = v["3.01"]
        if (
            ds_rev != "Receita de Venda de Bens e/ou Serviços"
            or v["1.01.03"][0] != "Contas a Receber"
        ):
            continue
        days = (date.fromisoformat(fim) - date.fromisoformat(ini)).days
        clients = v["1.01.03.01"][1] if "1.01.03.01" in v else 0.0
        receivables = clients or v["1.01.03"][1]
        if not 350 <= days <= 380 or revenue < MIN_REVENUE_BRL or receivables < 0:
            continue
        ga = -v["3.04.02"][1] if "3.04.02" in v else None
        out.append({"revenue": revenue, "receivables": receivables, "ga": ga})
    return out


def recompute(raw: Path, year: int, restatement_year: int) -> dict[str, float]:
    """PMR P50 (all), G&A/revenue P50 (mid-size) and % of restated DFPs, from the raw files."""
    nonfin = _nonfinancial(raw / "cvm-cad" / "cad_cia_aberta.csv")
    rows = _company_year(raw / "cvm-dfp" / f"dfp_cia_aberta_{year}.zip", year, nonfin)
    pmr = [r["receivables"] / r["revenue"] * 365 for r in rows]
    ga_media = [
        r["ga"] / r["revenue"] * 100
        for r in rows
        if r["ga"] is not None and r["ga"] > 0 and r["revenue"] < 300e6
    ]
    idx = member(
        raw / "cvm-dfp" / f"dfp_cia_aberta_{restatement_year}.zip",
        f"dfp_cia_aberta_{restatement_year}.csv",
    )
    max_version: dict[tuple[str, str], int] = {}
    for r in _rows(idx):
        k = (r["CNPJ_CIA"], r["DT_REFER"])
        max_version[k] = max(max_version.get(k, 0), int(r["VERSAO"]))
    restated = sum(v > 1 for v in max_version.values()) / len(max_version) * 100
    return {
        "pmr_p50": _p50(pmr),
        "pmr_n": float(len(pmr)),
        "ga_media_p50": _p50(ga_media),
        "ga_media_n": float(len(ga_media)),
        "dfp_restated_pct": restated,
        "dfp_docs": float(len(max_version)),
    }
