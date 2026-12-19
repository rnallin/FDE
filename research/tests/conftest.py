"""Shared fixtures: no network, no model key, and a small synthetic raw tree.

Companies, CNPJs and people below are invented. The layouts (headers, latin-1,
``;``, CRLF, scales) copy the real CVM, BCB and MTE files.
"""

from __future__ import annotations

import io
import json
import shutil
import socket
import zipfile
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path

import py7zr
import pytest

from state_of_work.config import Paths

FIXTURES = Path(__file__).parent / "fixtures"
RESEARCH = Path(__file__).resolve().parents[1]
YEARS = range(2021, 2026)


@pytest.fixture(autouse=True)
def _offline(monkeypatch: pytest.MonkeyPatch) -> None:
    def blocked(*_args: object, **_kwargs: object) -> None:
        raise AssertionError("tests must not open network connections")

    monkeypatch.setattr(socket.socket, "connect", blocked)
    monkeypatch.setattr(socket, "create_connection", blocked)
    monkeypatch.delenv("AI_GATEWAY_API_KEY", raising=False)
    monkeypatch.setenv("SOW_NO_REEXEC", "1")


@pytest.fixture
def fixtures() -> Path:
    return FIXTURES


@dataclass(frozen=True)
class Company:
    cnpj: str
    name: str
    sector: str
    revenue_k: float  # R$ thousand
    pmr: float
    ga_pct: float
    tax_days: float
    clients_line: bool = True  # False: 'Clientes' is 0 and all sits in 'Contas a Receber'


def synthetic_companies() -> list[Company]:
    out = []
    for i in range(24):
        mid = i < 12
        out.append(
            Company(
                cnpj=f"90.000.{i:03d}/0001-00",
                name=f"EMPRESA FICTÍCIA {i:02d} S.A.",
                sector="Alimentos" if mid else "Emp. Adm. Part. - Alimentos",
                revenue_k=200_000.0 if mid else 900_000.0,
                pmr=10.0 + 10.0 * (i % 12),
                ga_pct=2.0 + 3.0 * (i % 12),
                tax_days=2.0 + 4.0 * (i % 12),
                clients_line=i % 12 != 3,
            )
        )
    out.append(Company("91.000.000/0001-00", "BANCO FICTÍCIO S.A.", "Bancos", 9e6, 1, 1, 1))
    return out


def _csv(rows: Iterable[Iterable[object]]) -> bytes:
    return "".join(";".join(str(c) for c in r) + "\r\n" for r in rows).encode("latin-1")


_INDEX = [
    "CNPJ_CIA",
    "DT_REFER",
    "VERSAO",
    "DENOM_CIA",
    "CD_CVM",
    "CATEG_DOC",
    "ID_DOC",
    "DT_RECEB",
    "LINK_DOC",
]
_BAL = [
    "CNPJ_CIA",
    "DT_REFER",
    "VERSAO",
    "DENOM_CIA",
    "CD_CVM",
    "GRUPO_DFP",
    "MOEDA",
    "ESCALA_MOEDA",
    "ORDEM_EXERC",
    "DT_FIM_EXERC",
    "CD_CONTA",
    "DS_CONTA",
    "VL_CONTA",
    "ST_CONTA_FIXA",
]
_DRE = [*_BAL[:9], "DT_INI_EXERC", *_BAL[9:]]
_PAR = [
    "CNPJ_CIA",
    "DT_REFER",
    "VERSAO",
    "DENOM_CIA",
    "TP_RELAT_AUD",
    "TP_PARECER_DECL",
    "NUM_ITEM_PARECER_DECL",
    "TXT_PARECER_DECL",
]
EMPHASIS = (
    "Opinião Examinamos as demonstrações. Ênfase Reapresentação Chamamos a atenção para a nota 2,"
    " que trata da reapresentação dos valores correspondentes. Nossa opinião não está ressalvada."
    " Outros assuntos Demonstração do valor adicionado."
)


def _dfp_zip(path: Path, year: int, companies: list[Company]) -> None:
    ref, ini = f"{year}-12-31", f"{year}-01-01"
    index: list[list[object]] = [_INDEX]
    bpa: list[list[object]] = [_BAL]
    bpp: list[list[object]] = [_BAL]
    dre: list[list[object]] = [_DRE]
    par: list[list[object]] = [_PAR]
    for i, c in enumerate(companies):
        versions = 2 if i % 6 == 0 else 1
        for v in range(1, versions + 1):
            # the last company of each band files late
            received = f"{year + 1}-05-20" if i % 12 == 11 else f"{year + 1}-03-{10 + v}"
            index.append([c.cnpj, ref, v, c.name, f"{i:06d}", "DFP", 1000 + i, received, "x"])
        head = [c.cnpj, ref, versions, c.name, f"{i:06d}", "DF", "REAL", "MIL"]
        total = c.revenue_k * c.pmr / 365
        clients = total if c.clients_line else 0
        tax = c.revenue_k * c.tax_days / 365
        bank = c.sector == "Bancos"
        for code, name, value in (
            ("1", "Ativo Total", c.revenue_k),
            ("1.01.03", "Créditos" if bank else "Contas a Receber", total),
            ("1.01.03.01", "Clientes", clients),
            ("1.01.04", "Estoques", c.revenue_k * 0.05),
            ("1.01.06", "Tributos a Recuperar", tax),
        ):
            bpa.append([*head, "PENÚLTIMO", f"{year - 1}-12-31", code, name, value * 7, "S"])
            bpa.append([*head, "ÚLTIMO", ref, code, name, value, "S"])
        bpp.append([*head, "ÚLTIMO", ref, "2.01.02", "Fornecedores", c.revenue_k * 0.08, "S"])
        revenue_name = (
            "Receitas de Intermediação Financeira"
            if bank
            else "Receita de Venda de Bens e/ou Serviços"
        )
        for code, name, value in (
            ("3.01", revenue_name, c.revenue_k),
            ("3.02", "Custo dos Bens e/ou Serviços Vendidos", -0.6 * c.revenue_k),
            ("3.04.02", "Despesas Gerais e Administrativas", -c.ga_pct / 100 * c.revenue_k),
        ):
            dre.append([*head, "ÚLTIMO", ini, ref, code, name, value, "S"])
        text = EMPHASIS if i % 5 == 0 else "Opinião Examinamos as demonstrações financeiras."
        kind = "Relatório do Auditor Independente - Sem Ressalva"
        par.append([c.cnpj, ref, versions, c.name, "Sem Ressalva", kind, 1, text])
    path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(path, "w", zipfile.ZIP_STORED) as z:
        stem = "dfp_cia_aberta"
        z.writestr(f"{stem}_{year}.csv", _csv(index))
        z.writestr(f"{stem}_parecer_{year}.csv", _csv(par))
        for name, rows in (("BPA", bpa), ("BPP", bpp), ("DRE", dre)):
            z.writestr(f"{stem}_{name}_con_{year}.csv", _csv(rows))
            z.writestr(f"{stem}_{name}_ind_{year}.csv", _csv(rows[:1]))


def _itr_zip(path: Path, year: int, companies: list[Company]) -> None:
    rows: list[list[object]] = [_INDEX]
    quarters = (("03-31", "05-10"), ("06-30", "08-10"), ("09-30", "11-10"))
    for i, c in enumerate(companies):
        for end, received in quarters:
            rows.append(
                [
                    c.cnpj,
                    f"{year}-{end}",
                    1,
                    c.name,
                    f"{i:06d}",
                    "ITR",
                    i,
                    f"{year}-{received}",
                    "x",
                ]
            )
    path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(path, "w", zipfile.ZIP_STORED) as z:
        z.writestr(f"itr_cia_aberta_{year}.csv", _csv(rows))


def _seven_zip(path: Path, member: str, source: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with py7zr.SevenZipFile(path, "w") as z:
        z.writef(io.BytesIO(source.read_bytes()), member)


def write_raw(paths: Paths) -> None:
    """A complete raw tree for ``YEARS``, small enough to build in well under a second."""
    companies = synthetic_companies()
    cad_header = (FIXTURES / "cad_cia_aberta.csv").read_bytes().split(b"\r\n", 1)[0]
    cols = cad_header.decode("latin-1").split(";")
    cad_rows: list[list[str]] = [cols]
    for i, c in enumerate(companies):
        rec = dict.fromkeys(cols, "") | {
            "CNPJ_CIA": c.cnpj,
            "DENOM_SOCIAL": c.name,
            "DT_REG": "2005-01-01",
            "SIT": "ATIVO",
            "CD_CVM": str(i),
            "SETOR_ATIV": c.sector,
            "CATEG_REG": "Categoria A",
        }
        cad_rows.append([rec[k] for k in cols])
    cad = paths.raw / "cvm-cad" / "cad_cia_aberta.csv"
    cad.parent.mkdir(parents=True, exist_ok=True)
    cad.write_bytes(_csv(cad_rows))
    for y in YEARS:
        _dfp_zip(paths.raw / "cvm-dfp" / f"dfp_cia_aberta_{y}.zip", y, companies)
        _itr_zip(paths.raw / "cvm-itr" / f"itr_cia_aberta_{y}.zip", y, companies)
    selic = [
        {"data": f"01/{m:02d}/{y}", "valor": "15.00" if y == YEARS[-1] else "10.00"}
        for y in YEARS
        for m in range(1, 13)
    ]
    selic_path = paths.raw / "bcb-sgs-4189" / "selic_4189_2021_2025.json"
    selic_path.parent.mkdir(parents=True, exist_ok=True)
    selic_path.write_text(json.dumps(selic), encoding="utf-8")
    _seven_zip(
        paths.raw / "mte-novo-caged" / "CAGEDMOV202501.7z",
        "CAGEDMOV202501.txt",
        FIXTURES / "CAGEDMOV202501.txt",
    )
    _seven_zip(
        paths.raw / "mte-rais-estab" / "RAIS_ESTAB_PUB_2025.7z",
        "RAIS_ESTAB_PUB.COMT",
        FIXTURES / "RAIS_ESTAB_PUB.COMT",
    )


@pytest.fixture(scope="session")
def built(tmp_path_factory: pytest.TempPathFactory) -> Paths:
    """Synthetic raw tree staged once and shared (read-only) by the analysis tests."""
    from state_of_work.transform.pipeline import stage_all

    root = tmp_path_factory.mktemp("sow")
    paths = Paths.at(root)
    shutil.copy(RESEARCH / "sources.yaml", paths.sources_yaml)
    write_raw(paths)
    stage_all(paths, YEARS, log=lambda _m: None)
    return paths
