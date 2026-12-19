"""BCB (Selic) and MTE (Novo CAGED, RAIS) raw files → typed Arrow tables."""

from __future__ import annotations

import json
import re
import unicodedata
from datetime import date
from pathlib import Path

import duckdb
import pyarrow as pa
from pydantic import BaseModel, field_validator

# CBO 2002 occupations of accounting work (families 2522, 4131 and 3511).
ACCOUNTING_CBO = {
    "252205": "Auditor (contadores e afins)",
    "252210": "Contador",
    "252215": "Perito contábil",
    "413105": "Analista de folha de pagamento",
    "413110": "Auxiliar de contabilidade",
    "413115": "Auxiliar de faturamento",
    "351105": "Técnico de contabilidade",
}
ACCOUNTING_CNAE = "6920601"  # CNAE 2.0: atividades de contabilidade

CAGED_MEMBER = re.compile(r"CAGEDMOV\d{6}\.txt")
RAIS_ESTAB_MEMBER = re.compile(r"RAIS_ESTAB_PUB\.(txt|TXT|csv|CSV|COMT)")


class SelicPoint(BaseModel):
    data: str
    valor: float

    @field_validator("data")
    @classmethod
    def _date(cls, v: str) -> str:
        if not re.fullmatch(r"\d{2}/\d{2}/\d{4}", v):
            raise ValueError(f"bad date {v!r}")
        return v


def selic_table(path: Path) -> pa.Table:
    """SGS 4189 JSON → (month, selic_pct) with one row per month."""
    points = [SelicPoint.model_validate(p) for p in json.loads(path.read_text(encoding="utf-8"))]
    months, rates = [], []
    for p in points:
        d, m, y = (int(x) for x in p.data.split("/"))
        if not 0 <= p.valor <= 100:
            raise ValueError(f"implausible Selic {p.valor} in {p.data}")
        months.append(date(y, m, d))
        rates.append(p.valor)
    return pa.table({"month": pa.array(months, pa.date32()), "selic_pct": pa.array(rates)})


def _ascii(name: str) -> str:
    norm = unicodedata.normalize("NFKD", name)
    return re.sub(r"[^a-z0-9]+", "_", norm.encode("ascii", "ignore").decode().lower()).strip("_")


def _header(path: Path, encoding: str, delim: str = ";") -> list[str]:
    with path.open("r", encoding=encoding, errors="replace") as fh:
        cols = fh.readline().rstrip("\r\n").split(delim)
    return [_ascii(c.strip('"')) for c in cols]


def caged_table(con: duckdb.DuckDBPyConnection, txt: Path) -> pa.Table:
    """Movements of accounting occupations or in accounting firms, from one CAGEDMOV month."""
    names = _header(txt, "utf-8")
    required = {"competenciamov", "subclasse", "saldomovimentacao", "cbo2002ocupacao", "salario"}
    if not required <= set(names):
        raise ValueError(f"unexpected CAGED layout: {names}")
    return con.sql(
        """
        SELECT CAST(competenciamov AS INTEGER) AS competencia,
               uf,
               subclasse,
               CAST(saldomovimentacao AS INTEGER) AS saldo,
               cbo2002ocupacao AS cbo,
               TRY_CAST(replace(salario, ',', '.') AS DOUBLE) AS salario,
               TRY_CAST(replace(horascontratuais, ',', '.') AS DOUBLE) AS horas,
               unidadesalariocodigo AS unidade_salario,
               indtrabintermitente AS intermitente,
               indtrabparcial AS parcial,
               indicadoraprendiz AS aprendiz
        FROM read_csv(?, delim=';', header=true, all_varchar=true, names=?, quote='')
        WHERE list_contains(?, cbo2002ocupacao) OR subclasse = ?
        """,
        params=[str(txt), names, list(ACCOUNTING_CBO), ACCOUNTING_CNAE],
    ).to_arrow_table()


def rais_estab_table(con: duckdb.DuckDBPyConnection, txt: Path) -> pa.Table:
    """Accounting establishments (CNAE 6920-6/01) from the RAIS establishment file.

    RAIS 2025 ships a comma-separated, quoted, latin-1 file whose codes may carry
    leading spaces.
    """
    names = _header(txt, "latin-1", delim=",")
    cols = {
        "cnae": "cnae_2_0_subclasse_codigo",
        "ativos": "qtd_vinculos_ativos",
        "uf": "uf_codigo",
        "negativa": "ind_rais_negativa_codigo",
        "atividade": "ind_atividade_ano_codigo",
        "simples": "ind_estab_participante_simples_codigo",
        "tamanho": "tamanho_estabelecimento_codigo",
        "natureza": "natureza_juridica_codigo",
    }
    missing = [c for c in cols.values() if c not in names]
    if missing:
        raise ValueError(f"unexpected RAIS layout, missing {missing}: {names}")
    return con.sql(
        f"""
        SELECT trim({cols["uf"]}) AS uf,
               lpad(trim({cols["cnae"]}), 7, '0') AS cnae_subclasse,
               TRY_CAST(trim({cols["ativos"]}) AS INTEGER) AS vinculos_ativos,
               trim({cols["negativa"]}) AS rais_negativa,
               trim({cols["atividade"]}) AS ativo_no_ano,
               trim({cols["simples"]}) AS simples,
               trim({cols["tamanho"]}) AS tamanho,
               trim({cols["natureza"]}) AS natureza_juridica
        FROM read_csv(?, delim=',', quote='"', header=true, all_varchar=true, names=?,
                      encoding='latin-1')
        WHERE lpad(trim({cols["cnae"]}), 7, '0') = ?
        """,
        params=[str(txt), names, ACCOUNTING_CNAE],
    ).to_arrow_table()
