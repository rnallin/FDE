"""From benchmark gaps to R$ and ROI, in three scenarios.

Same formulas as ``plugin/skills/bottleneck-costing/scripts/cost_model.py`` and
``plugin/skills/roi-multiplier/scripts/roi.py`` (and ``service/lib/roi``):

- working capital: excess days × annual revenue ÷ 365 × annual cost of capital
- direct cost (G&A): excess percentage points ÷ 100 × annual revenue
- rework: events per year × hours per event × hourly cost
- benefit = annual cost × capture rate
- multiple = benefit ÷ (12 × monthly platform cost + one-time cost)
- payback (months) = one-time cost ÷ ((benefit − 12 × monthly cost) ÷ 12)

Scenarios: the benchmark target moves (conservative = peer P75, base = P50,
optimistic = P25, for indicators where lower is better) and so does the
capture rate. Every parameter is an explicit ``Assumption``.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import Literal

import duckdb

from state_of_work.transform.public import ACCOUNTING_CBO, ACCOUNTING_CNAE

SCENARIOS = ("conservative", "base", "optimistic")
SCENARIO_LABEL = {"conservative": "conservador", "base": "base", "optimistic": "otimista"}
TARGET_QUANTILE = {"conservative": 2, "base": 1, "optimistic": 0}  # index into [p25, p50, p75]
FORWARD = "premissa Forward (~), a validar no piloto"

ICP_BAND = "media"
MIN_PEER_N = 10


Unit = Literal["fração", "%", "R$", "R$/mês", "R$/h", "h", "h/mês", "quantil", "docs/ano"]


@dataclass(frozen=True)
class Assumption:
    id: str
    text: str
    value: float
    source: str
    unit: Unit

    def as_dict(self) -> dict[str, object]:
        return {
            "id": self.id,
            "text": self.text,
            "value": self.value,
            "unit": self.unit,
            "source": self.source,
        }


def ranged(
    id_: str, text: str, values: dict[str, float], source: str, unit: Unit = "fração"
) -> list[Assumption]:
    return [
        Assumption(
            f"{id_}_{SCENARIO_LABEL[s]}",
            f"{text} — cenário {SCENARIO_LABEL[s]}",
            values[s],
            source,
            unit,
        )
        for s in SCENARIOS
    ]


# ---------------------------------------------------------------------------
# Inputs computed from public data
# ---------------------------------------------------------------------------


def selic_mean(con: duckdb.DuckDBPyConnection, first: int, last: int) -> tuple[float, int]:
    """Arithmetic mean of SGS 4189 (% a.a.) over the months of ``first..last``."""
    mean, n = con.sql(
        "SELECT avg(selic_pct), count(*) FROM selic WHERE year(month) BETWEEN ? AND ?",
        params=[first, last],
    ).fetchall()[0]
    return float(mean), int(n)


@dataclass(frozen=True)
class Wage:
    cbo: str
    n: int
    p25: float
    p50: float
    p75: float


def accounting_wages(
    con: duckdb.DuckDBPyConnection, *, offices_only: bool = False
) -> dict[str, Wage]:
    """Monthly admission wage by CBO: full-time, paid monthly, no apprentices or intermittent.

    ``offices_only`` keeps admissions by accounting firms (CNAE 6920-6/01).
    """
    offices = f"AND subclasse = '{ACCOUNTING_CNAE}'" if offices_only else ""
    rows = con.sql(
        f"""
        SELECT cbo, count(*) AS n, quantile_cont(salario, [0.25, 0.5, 0.75]) AS q
        FROM caged_contabil
        WHERE saldo = 1 AND unidade_salario = '5' AND intermitente = '0' AND parcial = '0'
          AND aprendiz = '0' AND horas >= 30 AND salario BETWEEN 500 AND 100000
          AND cbo IN (SELECT unnest(?)) {offices}
        GROUP BY cbo
        """,
        params=[list(ACCOUNTING_CBO)],
    ).fetchall()
    return {cbo: Wage(cbo, int(n), q[0], q[1], q[2]) for cbo, n, q in rows}


CHARGES_RATE = 0.8  # encargos e benefícios sobre o salário (mesmo default de cost_model.py)
PRODUCTIVE_HOURS = 160.0


def hourly_cost(monthly_salary: float) -> float:
    return monthly_salary * (1 + CHARGES_RATE) / PRODUCTIVE_HOURS


# ---------------------------------------------------------------------------
# Platform cost (explicit premise, not a published price)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class PlatformCost:
    one_time_brl: float = 15_000.0
    subscription_brl_month: float = 2_000.0
    model_brl_month: float = 150.0
    oversight_hours_month: float = 8.0
    oversight_hourly_brl: float = 0.0  # filled with the accountant's hourly cost

    @property
    def monthly(self) -> float:
        return (
            self.subscription_brl_month
            + self.model_brl_month
            + self.oversight_hours_month * self.oversight_hourly_brl
        )

    @property
    def recurring_annual(self) -> float:
        return 12 * self.monthly

    @property
    def first_year(self) -> float:
        return self.recurring_annual + self.one_time_brl

    def assumptions(self) -> list[Assumption]:
        return [
            Assumption(
                "plataforma_implantacao",
                "Implantação e integração da plataforma (uma vez), R$",
                self.one_time_brl,
                FORWARD,
                "R$",
            ),
            Assumption(
                "plataforma_assinatura",
                "Assinatura da plataforma Forward, R$/mês",
                self.subscription_brl_month,
                FORWARD,
                "R$/mês",
            ),
            Assumption(
                "plataforma_modelo",
                "Custo de modelo (tokens), R$/mês",
                self.model_brl_month,
                FORWARD,
                "R$/mês",
            ),
            Assumption(
                "plataforma_supervisao_horas",
                "Supervisão humana (aprovações e revisão), h/mês",
                self.oversight_hours_month,
                FORWARD,
                "h/mês",
            ),
            Assumption(
                "plataforma_supervisao_custo_hora",
                "Custo-hora de quem supervisiona = salário de"
                " admissão mediano do contador × 1,8 (encargos) ÷ 160 h, R$/h",
                self.oversight_hourly_brl,
                "mte-novo-caged; encargos de 80% e 160 h/mês (premissa)",
                "R$/h",
            ),
        ]


def roi(benefit: float, platform: PlatformCost) -> dict[str, float | None]:
    net_annual = benefit - platform.recurring_annual
    return {
        "multiple": round(benefit / platform.first_year, 2),
        "paybackMonths": round(platform.one_time_brl / (net_annual / 12), 1)
        if net_annual > 0
        else None,
    }


RAMP_MONTHS = 6  # linear adoption ramp, Forward premise


def payback_with_ramp(
    benefit: float, platform: PlatformCost, ramp_months: int = RAMP_MONTHS
) -> int | None:
    """First month whose cumulative net benefit covers the one-time cost.

    The monthly benefit grows linearly and reaches its full value in month
    ``ramp_months``. ``None`` when it takes more than five years.
    """
    total = -platform.one_time_brl
    for month in range(1, 61):
        total += benefit / 12 * min(1.0, month / ramp_months) - platform.monthly
        if total >= 0:
            return month
    return None


# ---------------------------------------------------------------------------
# Gap to the peer benchmark, per company
# ---------------------------------------------------------------------------


@dataclass
class GapResult:
    indicator: str
    year: int
    n_band: int
    n_all: int
    mean_revenue_band: float
    cost_band_mean: dict[str, float]
    cost_band_median: dict[str, float]
    share_with_gap: dict[str, float]
    excess_mean: dict[str, float]
    aggregate_all: dict[str, float]
    peer_levels: dict[str, int] = field(default_factory=dict)


CAP_QUANTILE = 0.90
# slices of the ICP band, in R$ of annual net revenue
REVENUE_SLICES = ((0.0, 50e6), (50e6, 150e6), (150e6, 300e6))


def peer_quantiles_sql(column: str, second: str) -> str:
    """Per company-year: p25/p50/p75 of its peer group and the peer P90 (winsorization cap).

    Peer group: sector × size band × year when it has ``MIN_PEER_N`` companies;
    otherwise ``second`` (``sector`` or ``size_band``) × year; otherwise the year.
    """
    qs = f"quantile_cont(v, [0.25, 0.5, 0.75, {CAP_QUANTILE}]) AS q"
    return f"""
    WITH base AS (
        SELECT cnpj, year, sector, size_band, revenue, {column} AS v
        FROM company_year WHERE {column} IS NOT NULL
    ),
    g1 AS (SELECT sector, size_band, year, count(*) AS n, {qs} FROM base GROUP BY ALL),
    g2 AS (SELECT {second}, year, count(*) AS n, {qs} FROM base GROUP BY ALL),
    g3 AS (SELECT year, count(*) AS n, {qs} FROM base GROUP BY ALL)
    SELECT b.*,
           CASE WHEN g1.n >= {MIN_PEER_N} THEN 'setor_porte'
                WHEN g2.n >= {MIN_PEER_N} THEN '{second}'
                ELSE 'ano' END AS peer,
           CASE WHEN g1.n >= {MIN_PEER_N} THEN g1.q
                WHEN g2.n >= {MIN_PEER_N} THEN g2.q
                ELSE g3.q END AS q
    FROM base b
    JOIN g1 USING (sector, size_band, year)
    JOIN g2 USING ({second}, year)
    JOIN g3 USING (year)
    """


def gap_costs(
    con: duckdb.DuckDBPyConnection,
    column: str,
    second: str,
    year: int,
    unit_cost_sql: str,
    *,
    cap: bool = True,
) -> GapResult:
    """Mean annual cost per ICP company of the gap to its peer target, plus market totals.

    ``unit_cost_sql`` turns ``excess`` (indicator units above target) into R$ per
    year, with ``revenue`` in scope (e.g. ``excess * revenue / 365 * 0.10``).
    The indicator is capped at the peer group's P90 before the gap is measured,
    unless ``cap`` is off (sensitivity only).
    """
    peer = peer_quantiles_sql(column, second)
    value = "least(v, q[4])" if cap else "v"
    scen = ", ".join(
        f"greatest(0, {value} - q[{TARGET_QUANTILE[s] + 1}]) AS excess_{s}" for s in SCENARIOS
    )
    costs = ", ".join(
        f"({unit_cost_sql.replace('excess', f'excess_{s}')}) AS cost_{s}" for s in SCENARIOS
    )
    con.sql(
        f"""
        CREATE OR REPLACE TEMP VIEW gap_{column} AS
        WITH p AS ({peer}), e AS (SELECT *, {scen} FROM p WHERE year = {int(year)})
        SELECT *, {costs} FROM e
        """
    )
    agg_band = ", ".join(
        f"avg(cost_{s}), avg((excess_{s} > 0)::DOUBLE), avg(excess_{s}), median(cost_{s})"
        for s in SCENARIOS
    )
    band = con.sql(
        f"SELECT count(*), avg(revenue), {agg_band} FROM gap_{column} WHERE size_band = ?",
        params=[ICP_BAND],
    ).fetchall()[0]
    agg_all = ", ".join(f"sum(cost_{s})" for s in SCENARIOS)
    allrow = con.sql(f"SELECT count(*), {agg_all} FROM gap_{column}").fetchall()[0]
    levels = dict(
        con.sql(
            f"SELECT peer, count(*) FROM gap_{column} WHERE size_band = ? GROUP BY peer",
            params=[ICP_BAND],
        ).fetchall()
    )
    cost, share, excess, median = {}, {}, {}, {}
    for i, s in enumerate(SCENARIOS):
        cost[s], share[s], excess[s], median[s] = (float(v) for v in band[2 + 4 * i : 6 + 4 * i])
    return GapResult(
        indicator=column,
        year=year,
        n_band=int(band[0]),
        n_all=int(allrow[0]),
        mean_revenue_band=float(band[1]),
        cost_band_mean=cost,
        cost_band_median=median,
        share_with_gap=share,
        excess_mean=excess,
        aggregate_all={s: float(allrow[1 + i]) for i, s in enumerate(SCENARIOS)},
        peer_levels={k: int(v) for k, v in levels.items()},
    )


def gap_distribution(
    con: duckdb.DuckDBPyConnection, column: str, capture: dict[str, float], invested: float
) -> dict[str, object]:
    """How the gap cost is spread over the ICP band (the mean alone hides the skew).

    ``pays``: share of ICP companies whose own benefit covers the year-1 platform
    cost. ``top5``: share of the base cost that sits in the five largest gaps.
    ``median_with_gap``: median base cost among companies above the base target.
    ``cost_without_top5``: mean cost of the other companies, by scenario.
    ``by_revenue``: the same benefit by revenue slice, because the platform costs the
    same for every company while the gap cost grows with revenue.
    Reads the ``gap_<column>`` view created by ``gap_costs``.
    """
    rest = ", ".join(f"avg(cost_{s}) FILTER (WHERE pos > 5)" for s in SCENARIOS)
    pays = ", ".join(f"avg((cost_{s} * {capture[s]} >= {invested})::INTEGER)" for s in SCENARIOS)
    row = con.sql(
        f"""
        WITH g AS (
            SELECT *, row_number() OVER (ORDER BY cost_base DESC, cnpj) AS pos
            FROM gap_{column} WHERE size_band = ?
        )
        SELECT {pays},
               sum(cost_base) FILTER (WHERE pos <= 5) / nullif(sum(cost_base), 0),
               median(cost_base) FILTER (WHERE excess_base > 0),
               count(*) FILTER (WHERE excess_base > 0),
               {rest}
        FROM g
        """,
        params=[ICP_BAND],
    ).fetchall()[0]
    slices = []
    for low, high in REVENUE_SLICES:
        n, mean, share = con.sql(
            f"""
            SELECT count(*), avg(cost_base),
                   avg((cost_base * {capture["base"]} >= {invested})::INTEGER)
            FROM gap_{column}
            WHERE size_band = ? AND revenue > {low} AND revenue <= {high}
            """,
            params=[ICP_BAND],
        ).fetchall()[0]
        slices.append(
            {
                "low": low,
                "high": high,
                "n": int(n),
                "multiple": float(mean or 0.0) * capture["base"] / invested,
                "pays": float(share or 0.0),
            }
        )
    return {
        "pays": {s: float(row[i]) for i, s in enumerate(SCENARIOS)},
        "top5": float(row[3] or 0.0),
        "median_with_gap": float(row[4] or 0.0),
        "n_with_gap": int(row[5]),
        "cost_without_top5": {s: float(row[6 + i] or 0.0) for i, s in enumerate(SCENARIOS)},
        "by_revenue": slices,
    }


def yearly_costs(
    con: duckdb.DuckDBPyConnection,
    column: str,
    second: str,
    unit_cost_sql: str,
    years: Iterable[int],
) -> list[dict[str, float | int]]:
    """Base-case cost per ICP company in each year, same method and premises.

    Leaves the ``gap_<column>`` view on the last year of ``years``.
    """
    out: list[dict[str, float | int]] = []
    for y in years:
        g = gap_costs(con, column, second, y, unit_cost_sql)
        out.append(
            {
                "year": y,
                "n": g.n_band,
                "mean": g.cost_band_mean["base"],
                "median": g.cost_band_median["base"],
            }
        )
    return out


def sector_spread(con: duckdb.DuckDBPyConnection, column: str, year: int) -> tuple[float, float]:
    """P75 - P25 over all companies, and its mean inside sectors (weighted by n, n ≥ 10)."""
    total, within = con.sql(
        f"""
        WITH base AS (
            SELECT sector, {column} AS v FROM company_year
            WHERE year = {int(year)} AND {column} IS NOT NULL
        ),
        s AS (
            SELECT count(*) AS n, quantile_cont(v, 0.75) - quantile_cont(v, 0.25) AS iqr
            FROM base GROUP BY sector HAVING count(*) >= {MIN_PEER_N}
        )
        SELECT (SELECT quantile_cont(v, 0.75) - quantile_cont(v, 0.25) FROM base),
               (SELECT sum(n * iqr) / sum(n) FROM s)
        """
    ).fetchall()[0]
    return float(total), float(within if within is not None else total)


def restatement_rate(
    con: duckdb.DuckDBPyConnection, first: int, last: int
) -> tuple[float, float, int]:
    """Mean restated documents per company-year and DFP restatement share, ICP band."""
    mean_reap, share_dfp, n = con.sql(
        """
        SELECT avg(n_reap), avg((n_reap_dfp > 0)::DOUBLE), count(*)
        FROM company_quality WHERE size_band = ? AND year BETWEEN ? AND ?
        """,
        params=[ICP_BAND, first, last],
    ).fetchall()[0]
    return float(mean_reap), float(share_dfp), int(n)
