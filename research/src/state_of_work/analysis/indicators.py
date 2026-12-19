"""Indicator registry, company-level reporting-quality view, series and benchmarks.

All statistics are DuckDB ``quantile_cont`` (linear interpolation, the same
definition as numpy's default) plus ``count``. Percentiles and ``n`` always
travel together.
"""

from __future__ import annotations

from dataclasses import dataclass

import duckdb
import pyarrow as pa

from state_of_work.analysis.classify import SECTION_KINDS, Classifier, extract_sections
from state_of_work.analysis.warehouse import ALL, SIZE_BANDS

MIN_N = 10  # smallest group published as a benchmark or used as a peer group


@dataclass(frozen=True)
class Indicator:
    id: str
    name: str
    unit: str
    formula: str
    view: str
    column: str
    lower_is_better: bool = True
    chart: bool = True  # False for counts: their quartiles only jump between a few values


INDICATORS: dict[str, Indicator] = {
    i.id: i
    for i in (
        Indicator(
            "pmr_dias",
            "Prazo médio de recebimento (PMR)",
            "dias",
            "Clientes (BPA 1.01.03.01; se ausente ou zerada, 1.01.03 Contas a Receber) ÷ receita"
            " líquida (DRE 3.01) × 365, saldos de fim de exercício",
            "company_year",
            "pmr_dias",
        ),
        Indicator(
            "pme_dias",
            "Prazo médio de estocagem (PME)",
            "dias",
            "Estoques (BPA 1.01.04) ÷ custo dos bens e serviços vendidos (DRE 3.02) × 365",
            "company_year",
            "pme_dias",
        ),
        Indicator(
            "pmp_dias",
            "Prazo médio de pagamento (PMP)",
            "dias",
            "Fornecedores (BPP 2.01.02; conta zerada fica fora) ÷ custo dos bens e serviços"
            " vendidos (DRE 3.02) × 365",
            "company_year",
            "pmp_dias",
            lower_is_better=False,
        ),
        Indicator(
            "ciclo_caixa_dias",
            "Ciclo de caixa",
            "dias",
            "PMR + PME − PMP",
            "company_year",
            "ciclo_caixa_dias",
        ),
        Indicator(
            "ga_receita_pct",
            "Despesas gerais e administrativas sobre a receita líquida",
            "%",
            "Despesas gerais e administrativas (DRE 3.04.02, sinal invertido) ÷ receita líquida"
            " (DRE 3.01) × 100",
            "company_year",
            "ga_receita_pct",
        ),
        Indicator(
            "tributos_recuperar_dias",
            "Tributos a recuperar (circulante) em dias de receita",
            "dias",
            "Tributos a recuperar (BPA 1.01.06; conta zerada fica fora) ÷ receita líquida"
            " (DRE 3.01) × 365",
            "company_year",
            "tributos_recuperar_dias",
        ),
        Indicator(
            "reapresentacao_pct",
            "Entregas periódicas reapresentadas (DFP + ITR do ano)",
            "%",
            "Documentos do ano (DFP e ITR, pela data de referência) com versão > 1 ÷ documentos"
            " entregues no ano × 100, por companhia",
            "company_quality",
            "reapresentacao_pct",
            chart=False,
        ),
        Indicator(
            "prazo_dfp_dias",
            "Dias entre o fim do exercício e a primeira entrega da DFP",
            "dias",
            "Data de recebimento da versão 1 da DFP na CVM − data de encerramento do exercício",
            "company_quality",
            "prazo_dfp_dias",
        ),
        Indicator(
            "secoes_modificadas",
            "Seções de alerta no relatório do auditor",
            "seções",
            "Contagem, no relatório do auditor independente da DFP (última versão), das seções de"
            " ressalva, abstenção, opinião adversa, incerteza de continuidade e ênfase (extração"
            " por código)",
            "company_quality",
            "secoes_modificadas",
            chart=False,
        ),
    )
}


# Legal filing deadline of a DFP or ITR.
# - Res. CVM 80/2022, art. 30, II, "a" (3 months) and art. 31, II (45 days).
# - Deliberação CVM 849/2020: +2 months for DFP deadlines of 2020, +45 days for the 1Q20 ITR.
# - Deliberação CVM 862/2020: +15 days for the 2Q20 ITR.
# - A deadline on a weekend (or on Nov 15th) moves to the next business day
#   (Código Civil, art. 132, § 1º). Without this, 2011, 2021 and 2022 look far worse than they were.
DEADLINE_MACROS = (
    """
    CREATE OR REPLACE MACRO next_business_day(d) AS (
        WITH w AS (
            SELECT CAST(d AS DATE)
                   + CASE dayofweek(CAST(d AS DATE)) WHEN 6 THEN 2 WHEN 0 THEN 1 ELSE 0 END AS x
        )
        SELECT CASE WHEN month(x) = 11 AND day(x) = 15 THEN x + 1 ELSE x END FROM w
    )
    """,
    """
    CREATE OR REPLACE MACRO statutory_deadline(doc, ref) AS (
        CASE
            WHEN doc = 'DFP' AND ref BETWEEN DATE '2019-10-01' AND DATE '2020-09-30'
                THEN ref + INTERVAL 5 MONTH
            WHEN doc = 'DFP' THEN ref + INTERVAL 3 MONTH
            WHEN ref = DATE '2020-03-31' THEN ref + INTERVAL 90 DAY
            WHEN ref = DATE '2020-06-30' THEN ref + INTERVAL 60 DAY
            ELSE ref + INTERVAL 45 DAY
        END
    )
    """,
)


def auditor_sections_table(con: duckdb.DuckDBPyConnection, classifier: Classifier) -> pa.Table:
    """Sections of the latest auditor's report of each company and fiscal year, with themes."""
    rows = con.sql(
        """
        WITH latest AS (
            SELECT cnpj, dt_refer, max(versao) AS versao FROM auditor_reports GROUP BY ALL
        )
        SELECT a.cnpj, a.dt_refer, year(a.dt_refer) AS year,
               any_value(a.tp_relat_aud) AS tp_relat_aud,
               string_agg(a.text, ' ' ORDER BY a.num_item) AS text
        FROM auditor_reports a JOIN latest l USING (cnpj, dt_refer, versao)
        GROUP BY ALL
        """
    ).fetchall()
    out: dict[str, list[object]] = {
        "cnpj": [],
        "dt_refer": [],
        "year": [],
        "tp_relat_aud": [],
        "kind": [],
        "themes": [],
    }
    reports: list[tuple[object, object, int, object]] = []
    texts: list[str] = []
    kinds: list[str] = []
    for cnpj, dt_refer, year, tp, text in rows:
        for sec in extract_sections(text or ""):
            reports.append((cnpj, dt_refer, year, tp))
            texts.append(sec.text)
            kinds.append(sec.kind)
    labels = classifier.classify(texts)
    for (cnpj, dt_refer, year, tp), kind, themes in zip(reports, kinds, labels, strict=True):
        out["cnpj"].append(cnpj)
        out["dt_refer"].append(dt_refer)
        out["year"].append(year)
        out["tp_relat_aud"].append(tp)
        out["kind"].append(kind)
        out["themes"].append(themes)
    return pa.table(
        {
            "cnpj": pa.array(out["cnpj"], pa.string()),
            "dt_refer": pa.array(out["dt_refer"], pa.date32()),
            "year": pa.array(out["year"], pa.int64()),
            "tp_relat_aud": pa.array(out["tp_relat_aud"], pa.string()),
            "kind": pa.array(out["kind"], pa.string()),
            "themes": pa.array(out["themes"], pa.list_(pa.string())),
        }
    )


def create_quality_views(con: duckdb.DuckDBPyConnection, sections: pa.Table) -> None:
    """``company_quality``: restatements, filing delays and auditor sections per company-year."""
    con.register("auditor_sections", sections)
    for macro in DEADLINE_MACROS:
        con.sql(macro)
    kinds = ", ".join(f"count(*) FILTER (WHERE kind = '{k}') AS n_{k}" for k in SECTION_KINDS)
    con.sql(
        """
        CREATE OR REPLACE VIEW doc_versions AS
        WITH v AS (
            SELECT doc, cnpj, dt_refer, max(versao) AS max_versao,
                   min(CASE WHEN versao = 1 THEN dt_receb END) AS first_receb
            FROM filings GROUP BY ALL
        ), deadlines AS (
            SELECT doc, dt_refer, next_business_day(statutory_deadline(doc, dt_refer)) AS deadline
            FROM (SELECT DISTINCT doc, dt_refer FROM v)
        )
        SELECT v.*, d.deadline, v.first_receb > d.deadline AS late
        FROM v JOIN deadlines d USING (doc, dt_refer)
        """
    )
    con.sql(
        f"""
        CREATE OR REPLACE VIEW report_mods AS
        SELECT cnpj, year, count(*) AS secoes_modificadas, {kinds}
        FROM auditor_sections GROUP BY ALL
        """
    )
    con.sql(
        """
        CREATE OR REPLACE VIEW report_opinion AS
        WITH latest AS (
            SELECT cnpj, dt_refer, max(versao) AS versao FROM auditor_reports GROUP BY ALL
        ), r AS (
            SELECT a.cnpj, year(a.dt_refer) AS year,
                   max(a.tp_relat_aud) FILTER (WHERE a.tp_relat_aud IS NOT NULL) AS tp_relat_aud
            FROM auditor_reports a JOIN latest l USING (cnpj, dt_refer, versao)
            GROUP BY ALL
        )
        SELECT * FROM r
        """
    )
    con.sql(
        """
        CREATE OR REPLACE VIEW company_quality AS
        WITH docs AS (
            SELECT cnpj, year(dt_refer) AS year,
                   count(*) AS n_docs,
                   sum((max_versao > 1)::INTEGER) AS n_reap,
                   sum((doc = 'DFP' AND max_versao > 1)::INTEGER) AS n_reap_dfp,
                   max(CASE WHEN doc = 'DFP' THEN date_diff('day', dt_refer, first_receb) END)
                       AS prazo_dfp_dias,
                   max(CASE WHEN doc = 'DFP' THEN late::INTEGER END) AS dfp_atrasada,
                   sum(CASE WHEN doc = 'ITR' THEN late::INTEGER END) AS itr_atrasadas,
                   sum((doc = 'ITR')::INTEGER) AS n_itr
            FROM doc_versions GROUP BY ALL
        )
        SELECT cy.cnpj, cy.year, cy.sector, cy.size_band, cy.revenue,
               d.n_docs, d.n_reap, d.n_reap_dfp,
               100.0 * d.n_reap / d.n_docs AS reapresentacao_pct,
               d.prazo_dfp_dias, d.dfp_atrasada, d.itr_atrasadas, d.n_itr,
               coalesce(m.secoes_modificadas, 0) AS secoes_modificadas,
               coalesce(m.n_ressalva, 0) AS n_ressalva,
               coalesce(m.n_adversa, 0) AS n_adversa,
               coalesce(m.n_abstencao, 0) AS n_abstencao,
               coalesce(m.n_incerteza_continuidade, 0) AS n_incerteza_continuidade,
               coalesce(m.n_enfase, 0) AS n_enfase,
               o.tp_relat_aud
        FROM company_year cy
        JOIN docs d USING (cnpj, year)
        LEFT JOIN report_mods m USING (cnpj, year)
        LEFT JOIN report_opinion o USING (cnpj, year)
        """
    )


def series(
    con: duckdb.DuckDBPyConnection,
    ind: Indicator,
    *,
    size_band: str | None = None,
    sector: str | None = None,
) -> list[dict[str, float | int]]:
    """Yearly p25/p50/p75/n of one indicator, optionally inside one size band or sector."""
    where = [f"{ind.column} IS NOT NULL"]
    params: list[object] = []
    if size_band:
        where.append("size_band = ?")
        params.append(size_band)
    if sector:
        where.append("sector = ?")
        params.append(sector)
    rows = con.sql(
        f"""
        SELECT year, count(*) AS n, quantile_cont({ind.column}, [0.25, 0.5, 0.75]) AS q
        FROM {ind.view} WHERE {" AND ".join(where)}
        GROUP BY year ORDER BY year
        """,
        params=params,
    ).fetchall()
    return [
        {"year": int(y), "p25": q[0], "p50": q[1], "p75": q[2], "n": int(n)} for y, n, q in rows
    ]


def benchmarks(con: duckdb.DuckDBPyConnection, min_n: int = MIN_N) -> list[dict[str, object]]:
    """p25/p50/p75/n by indicator × sector × size band × year (``all`` = no filter)."""
    out: list[dict[str, object]] = []
    for ind in INDICATORS.values():
        rows = con.sql(
            f"""
            SELECT coalesce(sector, '{ALL}') AS sector,
                   coalesce(size_band, '{ALL}') AS size_band,
                   year, count(*) AS n,
                   quantile_cont({ind.column}, [0.25, 0.5, 0.75]) AS q
            FROM {ind.view}
            WHERE {ind.column} IS NOT NULL
            GROUP BY GROUPING SETS ((year), (year, size_band), (year, sector),
                                    (year, sector, size_band))
            HAVING count(*) >= ?
            ORDER BY sector, size_band, year
            """,
            params=[min_n],
        ).fetchall()
        for sector, band, year, n, q in rows:
            out.append(
                {
                    "indicatorId": ind.id,
                    "sector": sector,
                    "sizeBand": band,
                    "year": int(year),
                    "p25": q[0],
                    "p50": q[1],
                    "p75": q[2],
                    "n": int(n),
                }
            )
    return out


def size_band_label(band: str) -> str:
    return {b: label for b, label, _, _ in SIZE_BANDS}.get(band, "Todos os portes")


def quality_by_year(con: duckdb.DuckDBPyConnection) -> list[dict[str, float | int]]:
    """Shares of companies with each reporting-quality event, per year (analysis universe)."""
    rows = con.sql(
        """
        SELECT year, count(*) AS n,
               avg((n_ressalva + n_adversa + n_abstencao > 0)::DOUBLE) AS opiniao_modificada,
               avg((n_incerteza_continuidade > 0)::DOUBLE) AS incerteza_continuidade,
               avg((n_enfase > 0)::DOUBLE) AS enfase,
               avg((n_reap_dfp > 0)::DOUBLE) AS dfp_reapresentada,
               avg(dfp_atrasada::DOUBLE) AS dfp_atrasada,
               sum(itr_atrasadas)::DOUBLE / nullif(sum(n_itr), 0) AS itr_atrasada,
               avg(n_reap) AS docs_reapresentados
        FROM company_quality GROUP BY year ORDER BY year
        """
    )
    cols = rows.columns
    return [dict(zip(cols, r, strict=True)) for r in rows.fetchall()]


def all_filers_restatement(
    con: duckdb.DuckDBPyConnection, doc: str, year: int
) -> tuple[float, int]:
    """% of documents of ``doc`` with reference date in ``year`` whose latest version is > 1."""
    pct, n = con.sql(
        """
        SELECT 100 * avg((max_versao > 1)::DOUBLE), count(*)
        FROM doc_versions WHERE doc = ? AND year(dt_refer) = ?
        """,
        params=[doc, year],
    ).fetchall()[0]
    return float(pct), int(n)


def themes_by_kind(
    con: duckdb.DuckDBPyConnection, first: int, last: int
) -> list[dict[str, object]]:
    """Company-years citing each theme, by section group, in ``first..last`` (universe only)."""
    rows = con.sql(
        """
        WITH s AS (
            SELECT a.cnpj, a.year, a.kind, unnest(a.themes) AS theme
            FROM auditor_sections a JOIN company_year cy USING (cnpj, year)
            WHERE a.year BETWEEN ? AND ?
        )
        SELECT theme,
               count(DISTINCT (cnpj, year))
                   FILTER (WHERE kind IN ('ressalva', 'adversa', 'abstencao')) AS modificada,
               count(DISTINCT (cnpj, year)) FILTER (WHERE kind = 'incerteza_continuidade')
                   AS incerteza,
               count(DISTINCT (cnpj, year)) FILTER (WHERE kind = 'enfase') AS enfase,
               count(DISTINCT (cnpj, year)) AS total
        FROM s GROUP BY theme ORDER BY total DESC, theme
        """,
        params=[first, last],
    )
    cols = rows.columns
    return [dict(zip(cols, r, strict=True)) for r in rows.fetchall()]


def ifrs_emphasis_share(con: duckdb.DuckDBPyConnection) -> list[tuple[int, float, int]]:
    """Per year: share of companies with an emphasis whose theme is BR GAAP × IFRS (individual)."""
    return [
        (int(y), float(share), int(n))
        for y, share, n in con.sql(
            """
            WITH e AS (
                SELECT a.cnpj, a.year,
                       bool_or(list_contains(a.themes, 'pratica_contabil_ifrs')) AS ifrs
                FROM auditor_sections a JOIN company_year cy USING (cnpj, year)
                WHERE a.kind = 'enfase' GROUP BY ALL
            )
            SELECT year, avg(ifrs::DOUBLE), count(*) FROM e GROUP BY year ORDER BY year
            """
        ).fetchall()
    ]


def coverage(con: duckdb.DuckDBPyConnection, first: int, last: int) -> tuple[int, int]:
    """Companies in the analysis universe and their DFP + ITR documents in the period."""
    companies, filings = con.sql(
        """
        WITH u AS (SELECT DISTINCT cnpj FROM company_year WHERE year BETWEEN ? AND ?)
        SELECT (SELECT count(*) FROM u),
               (SELECT count(*) FROM doc_versions d JOIN u USING (cnpj)
                WHERE year(d.dt_refer) BETWEEN ? AND ?)
        """,
        params=[first, last, first, last],
    ).fetchall()[0]
    return int(companies), int(filings)


def extraction_recall(con: duckdb.DuckDBPyConnection) -> tuple[int, int]:
    """Company-years with a modified opinion (CVM type) and how many had a section found."""
    total, found = con.sql(
        """
        SELECT count(*),
               count(*) FILTER (WHERE n_ressalva + n_adversa + n_abstencao > 0)
        FROM company_quality
        WHERE tp_relat_aud IN ('Com Ressalva', 'Adverso', 'Negativa de Opinião')
        """
    ).fetchall()[0]
    return int(total), int(found)
