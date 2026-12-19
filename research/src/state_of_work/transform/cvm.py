"""CVM open data (DFP, ITR, cadastro) → typed Arrow tables.

CVM CSVs are latin-1, ';'-separated, CRLF. Every column is read as text and
typed explicitly here. Monetary values are normalized to R$ (``ESCALA_MOEDA``
MIL → x1000). Only the latest fiscal year of each statement
(``ORDEM_EXERC = 'ÚLTIMO'``) and a short list of accounts are kept.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from pathlib import Path

import duckdb
import pyarrow as pa
import pyarrow.csv as pcsv

from state_of_work.ingest.archives import read_zip_member

# Accounts of the standard (non-financial) CVM chart used by the indicators.
ACCOUNTS: dict[str, tuple[str, ...]] = {
    "BPA": ("1", "1.01", "1.01.01", "1.01.02", "1.01.03", "1.01.03.01", "1.01.04", "1.01.06"),
    "BPP": ("2.01", "2.01.02"),
    "DRE": ("3.01", "3.02", "3.03", "3.04", "3.04.01", "3.04.02", "3.05", "3.11"),
}

# Columns of the cadastro that we keep. Personal data (responsável, e-mail,
# telefone, endereço) is never read.
CAD_COLUMNS = (
    "CNPJ_CIA",
    "DENOM_SOCIAL",
    "CD_CVM",
    "SETOR_ATIV",
    "SIT",
    "CATEG_REG",
    "TP_MERC",
    "CONTROLE_ACIONARIO",
    "DT_REG",
    "DT_CANCEL",
)

_MEMBER = re.compile(r"(dfp|itr)_cia_aberta_(?:(?:BPA|BPP|DRE)_(?:con|ind)_|parecer_)?\d{4}\.csv")


class CsvReadStats:
    def __init__(self) -> None:
        self.skipped_rows = 0

    def handler(self, _row: object) -> str:
        self.skipped_rows += 1
        return "skip"


def read_cvm_csv(
    data: bytes,
    columns: Sequence[str] | None = None,
    stats: CsvReadStats | None = None,
) -> pa.Table:
    """Parse a CVM CSV (bytes) with every column as string."""
    first_line = data.split(b"\n", 1)[0].decode("latin-1").strip()
    header = first_line.split(";")
    if columns:
        missing = [c for c in columns if c not in header]
        if missing:
            raise ValueError(f"missing columns {missing} in header {header}")
    read = pcsv.ReadOptions(encoding="latin-1", block_size=1 << 24)
    parse = pcsv.ParseOptions(
        delimiter=";",
        newlines_in_values=True,
        invalid_row_handler=stats.handler if stats else None,
    )
    convert = pcsv.ConvertOptions(
        column_types=dict.fromkeys(header, pa.string()),
        include_columns=list(columns) if columns else None,
        strings_can_be_null=True,
    )
    return pcsv.read_csv(pa.BufferReader(data), read, parse, convert)


def member(zip_path: Path, name: str) -> bytes:
    return read_zip_member(zip_path, name, _MEMBER)


def filings_table(con: duckdb.DuckDBPyConnection, raw: pa.Table, doc: str) -> pa.Table:
    """Index of deliveries: one row per (company, reference date, version)."""
    con.register("raw_idx", raw)
    try:
        return con.sql(
            """
            SELECT ? AS doc,
                   CNPJ_CIA AS cnpj,
                   CD_CVM AS cd_cvm,
                   DENOM_CIA AS denom,
                   CAST(DT_REFER AS DATE) AS dt_refer,
                   CAST(VERSAO AS INTEGER) AS versao,
                   CAST(DT_RECEB AS DATE) AS dt_receb,
                   ID_DOC AS id_doc
            FROM raw_idx
            """,
            params=[doc],
        ).to_arrow_table()
    finally:
        con.unregister("raw_idx")


def accounts_table(
    con: duckdb.DuckDBPyConnection, raw: pa.Table, statement: str, consolidated: bool
) -> pa.Table:
    """Selected accounts of the latest fiscal year, values in R$."""
    codes = list(ACCOUNTS[statement])
    has_ini = "DT_INI_EXERC" in raw.column_names
    dt_ini = "CAST(DT_INI_EXERC AS DATE)" if has_ini else "CAST(NULL AS DATE)"
    con.register("raw_acc", raw)
    try:
        return con.sql(
            f"""
            SELECT CNPJ_CIA AS cnpj,
                   CD_CVM AS cd_cvm,
                   CAST(DT_REFER AS DATE) AS dt_refer,
                   CAST(VERSAO AS INTEGER) AS versao,
                   ? AS statement,
                   ? AS consolidated,
                   {dt_ini} AS dt_ini,
                   CAST(DT_FIM_EXERC AS DATE) AS dt_fim,
                   CD_CONTA AS cd_conta,
                   DS_CONTA AS ds_conta,
                   MOEDA AS moeda,
                   ESCALA_MOEDA AS escala,
                   CAST(VL_CONTA AS DOUBLE)
                     * CASE ESCALA_MOEDA WHEN 'MIL' THEN 1000 WHEN 'UNIDADE' THEN 1 END
                     AS value_brl
            FROM raw_acc
            WHERE ORDEM_EXERC = 'ÚLTIMO' AND list_contains(?, CD_CONTA)
            """,
            params=[statement, consolidated, codes],
        ).to_arrow_table()
    finally:
        con.unregister("raw_acc")


def auditor_reports_table(con: duckdb.DuckDBPyConnection, raw: pa.Table) -> pa.Table:
    """Independent auditor's reports only (not board or audit-committee statements)."""
    con.register("raw_par", raw)
    try:
        return con.sql(
            """
            SELECT CNPJ_CIA AS cnpj,
                   CAST(DT_REFER AS DATE) AS dt_refer,
                   CAST(VERSAO AS INTEGER) AS versao,
                   NULLIF(TRIM(TP_RELAT_AUD), '') AS tp_relat_aud,
                   TP_PARECER_DECL AS tp_parecer,
                   TRY_CAST(NUM_ITEM_PARECER_DECL AS INTEGER) AS num_item,
                   TXT_PARECER_DECL AS text
            FROM raw_par
            WHERE (TP_PARECER_DECL ILIKE '%auditor%independente%'
                   OR TP_PARECER_DECL ILIKE '%auditores independentes%')
              AND TP_PARECER_DECL NOT ILIKE 'Declara%'
            """
        ).to_arrow_table()
    finally:
        con.unregister("raw_par")


def companies_table(con: duckdb.DuckDBPyConnection, raw: pa.Table) -> pa.Table:
    """One row per CNPJ: active registration first, then the most recent one."""
    con.register("raw_cad", raw)
    try:
        return con.sql(
            """
            SELECT cnpj, denom, cd_cvm, setor_raw, sit, categ_reg, tp_merc, controle
            FROM (
                SELECT CNPJ_CIA AS cnpj,
                       DENOM_SOCIAL AS denom,
                       CD_CVM AS cd_cvm,
                       NULLIF(TRIM(SETOR_ATIV), '') AS setor_raw,
                       SIT AS sit,
                       CATEG_REG AS categ_reg,
                       TP_MERC AS tp_merc,
                       CONTROLE_ACIONARIO AS controle,
                       row_number() OVER (
                           PARTITION BY CNPJ_CIA
                           ORDER BY (SIT = 'ATIVO') DESC, TRY_CAST(DT_REG AS DATE) DESC NULLS LAST
                       ) AS rn
                FROM raw_cad
            ) WHERE rn = 1
            """
        ).to_arrow_table()
    finally:
        con.unregister("raw_cad")
