from __future__ import annotations

import copy
import json
import re
import statistics
import xml.etree.ElementTree as ET
from pathlib import Path

import pytest
from pydantic import ValidationError

from state_of_work import cli
from state_of_work.analysis.classify import KeywordClassifier
from state_of_work.config import Paths
from state_of_work.report import audit, build, charts
from state_of_work.report import markdown as md
from state_of_work.report.schema import Report
from tests.conftest import YEARS

STEM = "state_of_work_contabilidade_2026"


def _build(paths: Paths) -> list[Path]:
    return build.build_report(
        paths,
        vertical="contabilidade",
        first=YEARS[0],
        last=YEARS[-1],
        classifier=KeywordClassifier(),
    )


@pytest.fixture(scope="module")
def outputs(built: Paths) -> Paths:
    written = _build(built)
    assert all(p.exists() for p in written)
    return built


@pytest.fixture
def report(outputs: Paths) -> dict:
    return json.loads((outputs.out / f"{STEM}.json").read_text(encoding="utf-8"))


def test_json_follows_the_contract(report: dict) -> None:
    Report.model_validate(report)
    assert list(report) == [
        "id", "title", "vertical", "generatedAt", "coverage", "sources", "problems",
        "benchmarks", "marketSizing", "methodology", "limitations",
    ]  # fmt: skip
    assert report["vertical"] == "contabilidade-bpo"
    assert report["coverage"] == {"from": 2021, "to": 2025, "companies": 24, "filings": 480}
    assert [p["rank"] for p in report["problems"]] == list(range(1, len(report["problems"]) + 1))
    assert all(s["license"] for s in report["sources"])
    assert report["marketSizing"]["value"] == 2


def test_summaries_carry_the_caveats_the_site_needs(report: dict) -> None:
    """A page that shows only the summary still warns about the mean and the missing pilot."""
    for p in report["problems"]:
        assert "companhias abertas" in p["summary"] or "companhia aberta" in p["summary"]
        assert "na empresa mediana, o múltiplo é de" in p["summary"]
        assert "sem piloto" in p["summary"]


def test_typical_company_against_hand_computed_values(report: dict) -> None:
    problem = next(p for p in report["problems"] if p["id"] == "capital_de_giro")
    premise = {a["id"]: a["value"] for a in problem["assumptions"]}
    invested = premise["plataforma_implantacao"] + 12 * (
        premise["plataforma_assinatura"]
        + premise["plataforma_modelo"]
        + premise["plataforma_supervisao_horas"] * premise["plataforma_supervisao_custo_hora"]
    )
    # 12 mid-size peers with PMR of 10, 20, ... 120 days and R$ 200 mi of revenue
    pmr = [10.0 + 10.0 * k for k in range(12)]
    p25, p50, p75 = statistics.quantiles(pmr, n=4, method="inclusive")
    cap = statistics.quantiles(pmr, n=10, method="inclusive")[8]
    typical = problem["typicalCompany"]
    assert typical["n"] == 12
    for scenario, label, target in (
        ("conservative", "conservador", p75),
        ("base", "base", p50),
        ("optimistic", "otimista", p25),
    ):
        costs = [max(0.0, min(v, cap) - target) * 200e6 / 365 * 0.11 for v in pmr]
        benefits = [c * premise[f"captura_capital_giro_{label}"] for c in costs]
        assert typical["costBrl"][scenario] == pytest.approx(statistics.median(costs), abs=500)
        assert typical["multiple"][scenario] == pytest.approx(
            statistics.median(benefits) / invested, abs=0.006
        )
        assert typical["payingShare"][scenario] == pytest.approx(
            sum(b >= invested for b in benefits) / 12, abs=1e-4
        )


def test_report_carries_the_caveats_the_site_has_to_show(report: dict) -> None:
    for p in report["problems"]:
        assert sum(p["peerGroups"].values()) == p["typicalCompany"]["n"]
        without_top5 = p["concentration"]["multipleWithoutTop5"]["base"]
        weak = without_top5 < 1 <= p["roi"]["base"]["multiple"]
        assert p["evidence"] == ("indication" if weak else "supported")
        for s in ("conservative", "base", "optimistic"):
            floor, ramp = (p["roi"][s][k] for k in ("paybackMonths", "paybackRampMonths"))
            assert ramp is None or ramp >= floor
        units = {a["id"]: a["unit"] for a in p["assumptions"]}
        assert units["plataforma_assinatura"] == "R$/mês"
        assert all(units[i] == "fração" for i in units if i.startswith(("captura_", "ga_")))
    # the overlap warning is among the first limitations, the ones every page shows
    assert any(x.startswith("Não some os benefícios") for x in report["limitations"][:4])


def test_schema_rejects_bad_reports(report: dict) -> None:
    def broken(change) -> dict:
        r = copy.deepcopy(report)
        change(r)
        return r

    bad = [
        broken(lambda r: r.update(extra=1)),
        broken(lambda r: r["problems"][0].update(rank=9)),
        broken(lambda r: r["problems"][0]["costBrl"].update(conservative=1e12)),
        broken(lambda r: r["problems"][0]["assumptions"][0].update(source="achismo")),
        broken(lambda r: r["problems"][0]["agentSolution"].update(bucket="magic")),
        broken(lambda r: r["problems"][0].pop("typicalCompany")),
        broken(lambda r: r["problems"][0]["typicalCompany"]["payingShare"].update(optimistic=53)),
        broken(lambda r: r["problems"][0]["typicalCompany"].update(n=0)),
        broken(lambda r: r["problems"][0]["concentration"].update(top5CostShare=44)),
        broken(lambda r: r["problems"][0]["assumptions"][0].pop("unit")),
    ]
    for r in bad:
        with pytest.raises(ValidationError):
            Report.model_validate(r)


def test_markdown_has_every_required_section_and_no_raw_python(outputs: Paths) -> None:
    text = (outputs.out / f"{STEM}.md").read_text(encoding="utf-8")
    for heading in (
        "## 1. Sumário executivo",
        "## 4. Os três problemas",
        "## 8. Metodologia",
        "## 9. Limitações",
        "## Apêndice A. Conferência",
    ):
        assert heading in text
    assert text.count("| sim |") == 3  # the three recomputed numbers
    assert not re.search(r"\b(None|nan|True|False)\b|\{[a-z_]+\}", text)
    for link in re.findall(r"!\[[^\]]*\]\(([^)]+)\)", text):
        assert (outputs.out / link).exists()


def test_counts_get_no_quartile_chart(outputs: Paths) -> None:
    names = {p.stem for p in outputs.charts.glob("*.svg")}
    assert "pmr_dias" in names
    assert names.isdisjoint({"reapresentacao_pct", "secoes_modificadas"})


def test_build_fails_when_the_raw_files_disagree(
    outputs: Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    real = audit.recompute

    def off(*args: object) -> dict[str, float]:
        return real(*args) | {"pmr_p50": 1.0}  # type: ignore[arg-type]

    monkeypatch.setattr(audit, "recompute", off)
    with pytest.raises(RuntimeError, match="conference check failed"):
        _build(outputs)


def test_build_stops_when_no_problem_pays_for_the_platform(
    outputs: Paths, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(build.problems, "VIABLE_MULTIPLE", 1e9)
    with pytest.raises(RuntimeError, match="needs a new report narrative"):
        _build(outputs)


def test_check_tolerance() -> None:
    assert audit.Check("x", "y", 45.5665, 45.5665 + 1e-9).ok
    assert not audit.Check("x", "y", 45.5665, 45.57).ok


@pytest.mark.parametrize(
    ("value", "text"),
    [
        (0, "R$ 0"),
        (921.4, "R$ 921"),
        (264_000, "R$ 264 mil"),
        (999_600, "R$ 1,0 mi"),
        (10_307_000, "R$ 10,3 mi"),
        (999_960_000, "R$ 1,0 bi"),
        (51_288_123_133, "R$ 51,3 bi"),
        (1600, "R$ 1,6 mil"),
        (9_970, "R$ 10 mil"),
        (-1500, "-R$ 1,5 mil"),
    ],
)
def test_brl(value: float, text: str) -> None:
    assert md.brl(value) == text


def test_number_formatters() -> None:
    assert (md.num(5.25), md.num(0.525, 2), md.num(52.5, 0)) == ("5,3", "0,53", "53")  # half up
    assert (md.capture(0.15 * 0.35), md.capture(0.025)) == ("5,25%", "2,5%")
    assert md.num(1234567.891, 2) == "1.234.567,89"
    assert md.num(-0.04) == "0,0"
    assert md.pct(0.1234, 1) == "12,3%"
    assert (md.mult(12.04), md.mult(0.97), md.mult(0.998)) == ("12,0×", "0,97×", "0,99×")
    assert md.payback(None) == "não se paga"
    assert md.payback(1, digits=0) == "1 mês"
    assert md.payback(0.4) == "menos de 1 mês"
    assert md.payback(7.5) == "7,5 meses"


def test_chart_is_valid_svg_with_the_data_inside_the_axis() -> None:
    points = [
        {"year": 2020 + i, "p25": 0.0, "p50": float(i), "p75": 80.0 + i, "n": 10} for i in range(4)
    ]
    svg = charts.series_chart("A & B", "sub <x>", "dias", points, "fonte")
    root = ET.fromstring(svg)
    ns = "{http://www.w3.org/2000/svg}"
    tips = [t.text for t in root.iter(f"{ns}title")]
    assert "2023: P25 0,0 · P50 3,0 · P75 83,0 dias (n = 10)" in tips
    assert charts._nice_ticks(0, 83)[-1] >= 83
    ys = [float(y) for p in root.iter(f"{ns}path") for y in re.findall(r",(\d+\.\d)", p.get("d"))]
    assert min(ys) >= charts.M_TOP


def test_cli_build_runs_offline(
    outputs: Paths, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(cli, "Paths", lambda: outputs)
    args = ["build", "contabilidade", "--offline", "--first", "2021", "--last", "2025"]
    assert cli.main(args) == 0
    assert f"{STEM}.json" in capsys.readouterr().out
    with pytest.raises(SystemExit):
        cli.main(["build", "outra-vertical"])
