from __future__ import annotations

import json
import statistics
import subprocess
import sys
from dataclasses import replace
from datetime import date
from pathlib import Path

import duckdb
import pytest

from state_of_work.analysis import costing, indicators, problems
from state_of_work.analysis.classify import KeywordClassifier
from state_of_work.analysis.indicators import INDICATORS
from state_of_work.analysis.warehouse import connect
from tests.conftest import RESEARCH, YEARS, synthetic_companies

LAST = YEARS[-1]


@pytest.fixture
def con(built) -> duckdb.DuckDBPyConnection:
    con = connect(built.staging)
    sections = indicators.auditor_sections_table(con, KeywordClassifier())
    indicators.create_quality_views(con, sections)
    return con


def _company(con: duckdb.DuckDBPyConnection, i: int) -> dict[str, object]:
    rel = con.sql(
        "SELECT * FROM company_year WHERE year = ? AND cnpj = ?",
        params=[LAST, f"90.000.{i:03d}/0001-00"],
    )
    return dict(zip(rel.columns, rel.fetchall()[0], strict=True))


def test_indicator_formulas_against_hand_computed_values(con) -> None:
    r = _company(con, 4)  # pmr 50 days, G&A 14%, taxes 18 days, revenue R$ 200 mi
    assert r["revenue"] == 200_000_000
    assert r["size_band"] == "media"
    assert r["pmr_dias"] == pytest.approx(50)
    assert r["ga_receita_pct"] == pytest.approx(14)
    assert r["tributos_recuperar_dias"] == pytest.approx(18)
    assert r["pme_dias"] == pytest.approx(0.05 / 0.6 * 365)
    assert r["pmp_dias"] == pytest.approx(0.08 / 0.6 * 365)
    assert r["ciclo_caixa_dias"] == pytest.approx(50 + 0.05 / 0.6 * 365 - 0.08 / 0.6 * 365)


def test_zero_clients_line_falls_back_to_total_receivables(con) -> None:
    """Regression: companies that book everything in 'Contas a Receber' had a PMR of 0."""
    assert _company(con, 3)["pmr_dias"] == pytest.approx(40)


def test_universe_excludes_financials_and_normalizes_holding_sectors(con) -> None:
    rows = con.sql("SELECT DISTINCT sector FROM company_year").fetchall()
    assert rows == [("Alimentos",)]


def test_series_percentiles_match_the_standard_library(con) -> None:
    pmr = [c.pmr for c in synthetic_companies() if c.sector != "Bancos"]
    p25, p50, p75 = statistics.quantiles(pmr, n=4, method="inclusive")
    last = indicators.series(con, INDICATORS["pmr_dias"])[-1]
    assert (last["year"], last["n"]) == (LAST, 24)
    assert [last["p25"], last["p50"], last["p75"]] == pytest.approx([p25, p50, p75])


def test_benchmarks_respect_the_minimum_n_and_use_the_service_wildcard(con) -> None:
    bench = indicators.benchmarks(con)
    assert min(b["n"] for b in bench) >= indicators.MIN_N
    assert {b["sector"] for b in bench} == {"all", "Alimentos"}
    assert {b["sizeBand"] for b in bench} == {"all", "media", "grande"}
    assert indicators.benchmarks(con, min_n=25) == []


@pytest.mark.parametrize(
    ("doc", "ref", "deadline"),
    [
        ("DFP", "2024-12-31", "2025-03-31"),
        ("DFP", "2023-12-31", "2024-04-01"),  # Mar 31st 2024 was a Sunday
        ("DFP", "2019-12-31", "2020-06-01"),  # Del. 849: +2 months, then Sunday → Monday
        ("ITR", "2025-03-31", "2025-05-15"),
        ("ITR", "2021-03-31", "2021-05-17"),  # Saturday
        ("ITR", "2021-09-30", "2021-11-16"),  # Sunday, then the Nov 15th holiday
        ("ITR", "2020-03-31", "2020-06-29"),  # Del. 849: +45 days
        ("ITR", "2020-06-30", "2020-08-31"),  # Del. 862: +15 days, then Saturday → Monday
    ],
)
def test_statutory_deadline(con, doc: str, ref: str, deadline: str) -> None:
    got = con.sql(
        "SELECT next_business_day(statutory_deadline(?, CAST(? AS DATE)))", params=[doc, ref]
    ).fetchall()[0][0]
    assert got == date.fromisoformat(deadline)


def test_quality_view_counts_restatements_and_late_filings(con) -> None:
    q = indicators.quality_by_year(con)[-1]
    assert q["n"] == 24
    assert q["dfp_reapresentada"] == pytest.approx(4 / 24)  # i % 6 == 0
    assert q["dfp_atrasada"] == pytest.approx(2 / 24)  # i % 12 == 11
    assert q["itr_atrasada"] == 0
    assert q["enfase"] == pytest.approx(5 / 24)  # i % 5 == 0


def test_gap_costs_against_hand_computed_values(con) -> None:
    g = costing.gap_costs(con, "pmr_dias", "sector", LAST, "excess * revenue / 365 * 0.10")
    pmr = [10.0 + 10.0 * k for k in range(12)]  # peer group: Alimentos × média, n = 12
    q = statistics.quantiles(pmr, n=4, method="inclusive")
    cap = statistics.quantiles(pmr, n=10, method="inclusive")[8]
    for scenario, target in zip(costing.SCENARIOS, reversed(q), strict=True):
        costs = [max(0.0, min(v, cap) - target) * 200e6 / 365 * 0.10 for v in pmr]
        assert g.cost_band_mean[scenario] == pytest.approx(statistics.mean(costs))
        assert g.cost_band_median[scenario] == pytest.approx(statistics.median(costs))
    assert g.peer_levels == {"setor_porte": 12}
    assert (g.n_band, g.n_all) == (12, 24)


def test_gap_distribution_counts_companies_for_which_the_agent_pays(con) -> None:
    costing.gap_costs(con, "pmr_dias", "sector", LAST, "excess * revenue / 365 * 0.10")
    capture = dict.fromkeys(costing.SCENARIOS, 1.0)
    d = costing.gap_distribution(con, "pmr_dias", capture, invested=1.0)
    assert d["n_with_gap"] == 6
    assert d["pays"]["base"] == pytest.approx(0.5)
    assert 0 < d["top5"] <= 1
    costs = sorted(
        r[0]
        for r in con.sql("SELECT cost_base FROM gap_pmr_dias WHERE size_band = 'media'").fetchall()
    )
    assert d["cost_without_top5"]["base"] == pytest.approx(statistics.mean(costs[:-5]))
    # every synthetic mid-size company has R$ 200 mi of revenue: all in the last slice
    assert [s["n"] for s in d["by_revenue"]] == [0, 0, 12]
    assert d["by_revenue"][-1]["pays"] == d["pays"]["base"]


def test_yearly_costs_repeat_the_method_and_leave_the_view_on_the_last_year(con) -> None:
    unit = "excess * revenue / 365 * 0.10"
    rows = costing.yearly_costs(con, "pmr_dias", "sector", unit, [LAST - 1, LAST])
    last = costing.gap_costs(con, "pmr_dias", "sector", LAST, unit)
    assert [r["year"] for r in rows] == [LAST - 1, LAST]
    assert rows[-1]["mean"] == pytest.approx(last.cost_band_mean["base"])
    assert rows[-1]["median"] == pytest.approx(last.cost_band_median["base"])
    costing.yearly_costs(con, "pmr_dias", "sector", unit, [LAST])
    assert con.sql("SELECT DISTINCT year FROM gap_pmr_dias").fetchall() == [(LAST,)]


def test_sector_spread_with_a_single_sector_equals_the_total(con) -> None:
    total, within = costing.sector_spread(con, "pmr_dias", LAST)
    assert total == pytest.approx(within)
    assert total > 0


def _plugin_roi(cost: dict, capture: dict, p: costing.PlatformCost, tmp_path: Path) -> dict:
    case = {
        "annual_bottleneck_cost_brl": cost,
        "capture_rate": capture,
        "costs": {
            "one_time_brl": p.one_time_brl,
            "subscription_brl_month": p.subscription_brl_month,
            "other_recurring_brl_month": p.model_brl_month,
            "oversight_minutes_per_month": p.oversight_hours_month * 60,
            "oversight_hourly_brl": p.oversight_hourly_brl,
        },
    }
    path = tmp_path / "case.json"
    path.write_text(json.dumps(case), encoding="utf-8")
    script = RESEARCH.parent / "plugin/skills/roi-multiplier/scripts/roi.py"
    if not script.exists():
        pytest.skip("plugin not present in this checkout")
    out = subprocess.run(
        [sys.executable, "-I", str(script), str(path), "--json"],
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(out.stdout)["scenarios"]


def test_roi_matches_the_plugin_script(tmp_path: Path) -> None:
    cost = {"conservative": 131_000, "base": 1_055_000, "optimistic": 1_773_000}
    capture = {"conservative": 0.10, "base": 0.35, "optimistic": 0.50}
    platform = costing.PlatformCost(oversight_hourly_brl=46.35)
    theirs = _plugin_roi(cost, capture, platform, tmp_path)
    for s in costing.SCENARIOS:
        mine = costing.roi(cost[s] * capture[s], platform)
        assert mine["multiple"] == theirs[s]["multiple"]
        assert mine["paybackMonths"] == theirs[s]["payback_months"]
    assert costing.roi(13_100, platform)["paybackMonths"] is None


def test_payback_with_ramp_is_never_faster_than_without() -> None:
    platform = costing.PlatformCost(one_time_brl=10_000, subscription_brl_month=1_000)
    platform = replace(platform, model_brl_month=0, oversight_hours_month=0)
    # 12k a month at full speed; 6-month ramp: month 1 nets 1k, month 2 3k, month 3 5k, month 4 7k
    assert costing.payback_with_ramp(144_000, platform, ramp_months=6) == 4
    assert costing.payback_with_ramp(144_000, platform, ramp_months=1) == 1
    assert costing.roi(144_000, platform)["paybackMonths"] == 0.9
    assert costing.payback_with_ramp(12_000, platform) is None


def test_sensitivity_moves_one_premise_at_a_time(con) -> None:
    ga = next(p for p in problems.evaluate(_context(con)) if p.id == "custo_administrativo")
    s = ga.sensitivity
    (base,) = s["base"]
    assert base == pytest.approx(ga.roi["base"]["multiple"], abs=0.01)
    assert s["plataforma"] == pytest.approx((base / 2, base * 2))
    assert s["parcela_backoffice"] == pytest.approx((base * 10 / 15, base * 20 / 15))
    assert s["parcela_automatizavel"] == pytest.approx((base * 25 / 35, base * 50 / 35))
    assert s["sem_corte"][0] >= base
    assert "selic" not in s  # G&A is a direct cost, not a financing cost


def _context(con, **kw) -> problems.Context:
    selic, months = costing.selic_mean(con, YEARS[0], LAST)
    selic_last, _ = costing.selic_mean(con, LAST, LAST)
    hourly = costing.hourly_cost(costing.accounting_wages(con)["252210"].p50)
    defaults = {
        "con": con, "year": LAST, "first": YEARS[0], "last": LAST, "selic_pct": selic,
        "selic_last_pct": selic_last, "selic_months": months, "hourly": hourly,
        "platform": costing.PlatformCost(oversight_hourly_brl=hourly),
        "quality_years": (LAST - 3, LAST - 1),
    }  # fmt: skip
    return problems.Context(**(defaults | kw))


def test_ranking_follows_the_base_benefit_and_drops_what_does_not_pay(con) -> None:
    evaluated = problems.evaluate(_context(con))
    ranked = sorted((p for p in evaluated if p.rank), key=lambda p: p.rank)
    benefits = [p.benefit["base"] for p in ranked]
    assert benefits == sorted(benefits, reverse=True)
    assert all(p.roi["base"]["multiple"] >= problems.VIABLE_MULTIPLE for p in ranked)
    quality = next(p for p in evaluated if p.id == "qualidade_reporte")
    assert quality.rank is None  # four restatements a year do not pay for a platform

    expensive = costing.PlatformCost(one_time_brl=1e12)
    assert not any(p.rank for p in problems.evaluate(_context(con, platform=expensive)))


def test_every_problem_has_a_range_and_declares_the_platform_premises(con) -> None:
    for p in problems.evaluate(_context(con)):
        assert p.cost["conservative"] <= p.cost["base"] <= p.cost["optimistic"]
        ids = [a.id for a in p.assumptions]
        assert len(ids) == len(set(ids)), p.id
        assert {"plataforma_implantacao", "plataforma_assinatura"} <= set(ids)
        assert all(a.source for a in p.assumptions)
        if p.gap:
            assert sum(p.facts["peer_levels"].values()) == p.facts["n_icp"]
            assert len(p.facts["by_year"]) == len(YEARS)
        assert {b for _, b in p.steps} <= {"delete", "plain_code", "agent", "human"}


def test_selic_mean_and_hourly_cost(con) -> None:
    assert costing.selic_mean(con, YEARS[0], LAST) == (pytest.approx(11.0), 60)
    assert costing.hourly_cost(4120) == pytest.approx(46.35)
