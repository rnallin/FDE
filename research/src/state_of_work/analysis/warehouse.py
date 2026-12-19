"""DuckDB views over the staging Parquet files.

Every number in the report is computed here (or in the other ``analysis``
modules) in SQL: counts, sums, percentiles. Nothing numeric comes from a model.

Main view: ``company_year`` — one row per non-financial company and fiscal
year, with revenue, COGS, G&A, receivables, inventories, suppliers and the
derived indicators.
"""

from __future__ import annotations

from pathlib import Path

import duckdb

# Sectors whose chart of accounts is not the commercial/industrial one.
FINANCIAL_SECTORS = (
    "Arrendamento Mercantil",
    "Bancos",
    "Bolsas de Valores/Mercadorias e Futuros",
    "Crédito Imobiliário",
    "Factoring",
    "Intermediação Financeira",
    "Securitização de Recebíveis",
    "Seguradoras e Corretoras",
)

# Holding-company labels ("Emp. Adm. Part. - <setor>") use abbreviations.
SECTOR_ALIASES = {
    "Const. Civil, Mat. Const. e Decoração": "Construção Civil, Mat. Constr. e Decoração",
    "Máqs., Equip., Veíc. e Peças": "Máquinas, Equipamentos, Veículos e Peças",
    "Serviços médicos": "Serviços Médicos",
    "Sem Setor Principal": "Holdings sem setor principal",
    "Emp. Adm. Participações": "Holdings sem setor principal",
    "Serviços em Geral": "Serviços Diversos",
}

# Minimum revenue (R$) for a company-year to enter the analysis: the lower
# bound of a "média empresa" in the BNDES size classification.
MIN_REVENUE_BRL = 4_800_000.0

# Size bands by annual net revenue (nominal R$). The first band is the
# BNDES "média empresa" (R$ 4,8 mi to R$ 300 mi), the ICP of the Forward.
SIZE_BANDS: tuple[tuple[str, str, float, float], ...] = (
    ("media", "Média (R$ 4,8 mi a 300 mi)", MIN_REVENUE_BRL, 300e6),
    ("grande", "Grande (R$ 300 mi a 4 bi)", 300e6, 4e9),
    ("muito_grande", "Muito grande (acima de R$ 4 bi)", 4e9, float("inf")),
)

ALL = "all"  # same "no filter" value as service/lib/services/benchmarks.ts


def normalize_sector_sql(col: str) -> str:
    """SQL expression mapping the CVM ``SETOR_ATIV`` label to a canonical sector."""
    stripped = f"trim(regexp_replace({col}, '^Emp\\. Adm\\. Part\\. ?- ?', ''))"
    cases = " ".join(f"WHEN {stripped} = '{k}' THEN '{v}'" for k, v in SECTOR_ALIASES.items())
    return f"CASE WHEN {col} IS NULL THEN 'Não informado' {cases} ELSE {stripped} END"


def size_band_sql(col: str) -> str:
    whens = " ".join(
        f"WHEN {col} >= {lo} AND {col} < {hi if hi != float('inf') else 1e18} THEN '{bid}'"
        for bid, _, lo, hi in SIZE_BANDS
    )
    return f"CASE {whens} END"


def connect(staging: Path) -> duckdb.DuckDBPyConnection:
    """In-memory DuckDB with one view per staging table plus the analysis views."""
    con = duckdb.connect()
    con.sql("SET enable_progress_bar = false")
    for name in ("companies", "filings", "accounts", "auditor_reports", "selic"):
        path = staging / f"{name}.parquet"
        if path.exists():
            con.sql(f"CREATE VIEW {name} AS SELECT * FROM read_parquet('{path.as_posix()}')")
    for name in ("caged_contabil", "rais_estab_contabil"):
        path = staging / f"{name}.parquet"
        if path.exists():
            con.sql(f"CREATE VIEW {name} AS SELECT * FROM read_parquet('{path.as_posix()}')")
    _create_views(con)
    return con


def _create_views(con: duckdb.DuckDBPyConnection) -> None:
    fin = ", ".join(f"'{s}'" for s in FINANCIAL_SECTORS)
    con.sql(
        f"""
        CREATE VIEW company_sector AS
        SELECT cnpj, denom, {normalize_sector_sql("setor_raw")} AS sector, categ_reg
        FROM companies
        """
    )
    con.sql(
        f"""
        CREATE VIEW company_sector_nonfin AS
        SELECT * FROM company_sector WHERE sector NOT IN ({fin})
        """
    )
    # Use consolidated statements when the company publishes them for that
    # reference date, otherwise the individual ones.
    con.sql(
        """
        CREATE VIEW acc_basis AS
        WITH basis AS (
            SELECT cnpj, dt_refer, bool_or(consolidated AND statement = 'DRE') AS has_con
            FROM accounts GROUP BY ALL
        )
        SELECT a.* FROM accounts a JOIN basis b USING (cnpj, dt_refer)
        WHERE a.consolidated = b.has_con
        """
    )
    # The CVM chart of accounts is fixed, so a line a company does not use comes as 0.
    # - receivables: 'Clientes' (1.01.03.01) = 0 with a positive 'Contas a Receber'
    #   (1.01.03) means everything was booked in the parent line (Petrobras, Gerdau…).
    # - taxes, suppliers and G&A = 0 means "reported in another line": unknown, not zero.
    con.sql(
        """
        CREATE VIEW fundamentals AS
        SELECT cnpj,
               dt_refer,
               year(dt_refer) AS year,
               any_value(consolidated) AS consolidated,
               max(CASE WHEN cd_conta = '3.01' THEN value_brl END) AS revenue,
               max(CASE WHEN cd_conta = '3.01' THEN ds_conta END) AS ds_revenue,
               max(CASE WHEN cd_conta = '3.01' THEN date_diff('day', dt_ini, dt_fim) END)
                   AS period_days,
               -max(CASE WHEN cd_conta = '3.02' THEN value_brl END) AS cogs,
               -max(CASE WHEN cd_conta = '3.04.02' THEN value_brl END) AS ga,
               max(CASE WHEN cd_conta = '3.04.02' THEN ds_conta END) AS ds_ga,
               -max(CASE WHEN cd_conta = '3.04.01' THEN value_brl END) AS selling,
               coalesce(nullif(max(CASE WHEN cd_conta = '1.01.03.01' THEN value_brl END), 0),
                        max(CASE WHEN cd_conta = '1.01.03' THEN value_brl END)) AS receivables,
               max(CASE WHEN cd_conta = '1.01.03' THEN ds_conta END) AS ds_receivables,
               max(CASE WHEN cd_conta = '1.01.04' THEN value_brl END) AS inventory,
               nullif(max(CASE WHEN cd_conta = '1.01.06' THEN value_brl END), 0)
                   AS tax_recoverable,
               max(CASE WHEN cd_conta = '1.01.06' THEN ds_conta END) AS ds_tax_recoverable,
               nullif(max(CASE WHEN cd_conta = '2.01.02' THEN value_brl END), 0) AS suppliers,
               max(CASE WHEN cd_conta = '2.01.02' THEN ds_conta END) AS ds_suppliers,
               max(CASE WHEN cd_conta = '1' THEN value_brl END) AS total_assets
        FROM acc_basis
        GROUP BY ALL
        """
    )
    con.sql(
        f"""
        CREATE VIEW company_year AS
        WITH f AS (
            SELECT *,
                   row_number() OVER (PARTITION BY cnpj, year ORDER BY dt_refer DESC) AS rn
            FROM fundamentals
        )
        SELECT f.cnpj, f.dt_refer, f.year, s.sector, s.denom,
               {size_band_sql("f.revenue")} AS size_band,
               f.consolidated, f.revenue, f.cogs, f.ga, f.selling, f.receivables,
               f.inventory, f.suppliers, f.tax_recoverable, f.total_assets,
               f.receivables / f.revenue * 365 AS pmr_dias,
               CASE WHEN f.cogs > 0 THEN f.inventory / f.cogs * 365 END AS pme_dias,
               CASE WHEN f.cogs > 0 THEN f.suppliers / f.cogs * 365 END AS pmp_dias,
               CASE WHEN f.cogs > 0
                    THEN (f.receivables / f.revenue + (f.inventory - f.suppliers) / f.cogs) * 365
               END AS ciclo_caixa_dias,
               CASE WHEN f.ga > 0 THEN f.ga / f.revenue * 100 END AS ga_receita_pct,
               f.tax_recoverable / f.revenue * 365 AS tributos_recuperar_dias
        FROM f JOIN company_sector_nonfin s USING (cnpj)
        WHERE f.rn = 1
          AND f.ds_revenue = 'Receita de Venda de Bens e/ou Serviços'
          AND f.ds_receivables = 'Contas a Receber'
          AND f.period_days BETWEEN 350 AND 380
          AND f.revenue >= {MIN_REVENUE_BRL}
          AND f.receivables >= 0
        """
    )
