#!/usr/bin/env python3
"""Annual cost of operational bottlenecks in BRL, in three scenarios.

Usage:
    python cost_model.py bottlenecks.json            # markdown table
    python cost_model.py bottlenecks.json --json     # machine-readable

Input (JSON):
{
  "bottlenecks": [
    {"id": "ap_rework", "name": "Retrabalho em faturas", "type": "rework",
     "params": {"volume_per_month": 1200,
                "loop_rate": {"conservative": 0.15, "base": 0.22, "optimistic": 0.30},
                "minutes_per_loop": 12,
                "hourly_cost_brl": 85},
     "sources": {"volume_per_month": "export ERP jan-jun/2026",
                 "loop_rate": "log de status, n=7.214"}}
  ]
}

Any param may be a number (same in all scenarios) or an object with
"conservative" / "base" / "optimistic". Conservative = the lowest plausible
cost, so savings claims built on it are the safest.

Types and formulas (annual):
  labor            volume_per_month * minutes_per_unit / 60 * hourly * 12
  rework           volume_per_month * loop_rate * minutes_per_loop / 60 * hourly * 12
  working_capital  excess_days * annual_revenue_brl / 365 * annual_cost_of_capital
  errors           events_per_month * cost_per_event_brl * 12
  lost_revenue     opportunities_per_year * loss_rate_gap * average_ticket_brl * gross_margin
  fixed            annual_cost_brl

hourly = hourly_cost_brl, or monthly_salary_brl * (1 + charges_rate) / productive_hours_month.
Standard library only.
"""

from __future__ import annotations

import argparse
import json
import sys
from typing import Any

SCENARIOS = ("conservative", "base", "optimistic")

FORMULAS = {
    "labor": "volume/mês × min/unidade ÷ 60 × custo-hora × 12",
    "rework": "volume/mês × taxa de loop × min/loop ÷ 60 × custo-hora × 12",
    "working_capital": "dias excedentes × receita anual ÷ 365 × custo de capital anual",
    "errors": "eventos/mês × custo por evento × 12",
    "lost_revenue": "oportunidades/ano × gap de perda × ticket médio × margem bruta",
    "fixed": "custo anual direto",
}


def pick(value: Any, scenario: str) -> float:
    if isinstance(value, dict):
        if scenario not in value:
            raise ValueError(f"missing scenario '{scenario}' in {value}")
        return float(value[scenario])
    return float(value)


def hourly(params: dict[str, Any], scenario: str) -> float:
    if "hourly_cost_brl" in params:
        return pick(params["hourly_cost_brl"], scenario)
    if "monthly_salary_brl" in params:
        salary = pick(params["monthly_salary_brl"], scenario)
        charges = pick(params.get("charges_rate", 0.8), scenario)
        hours = pick(params.get("productive_hours_month", 160), scenario)
        if hours <= 0:
            raise ValueError("productive_hours_month must be > 0")
        return salary * (1 + charges) / hours
    raise ValueError("labor/rework needs hourly_cost_brl or monthly_salary_brl")


def annual_cost(kind: str, params: dict[str, Any], scenario: str) -> float:
    p = lambda key: pick(params[key], scenario)  # noqa: E731
    if kind == "labor":
        return p("volume_per_month") * p("minutes_per_unit") / 60 * hourly(params, scenario) * 12
    if kind == "rework":
        return (
            p("volume_per_month") * p("loop_rate") * p("minutes_per_loop") / 60
            * hourly(params, scenario) * 12
        )
    if kind == "working_capital":
        return p("excess_days") * p("annual_revenue_brl") / 365 * p("annual_cost_of_capital")
    if kind == "errors":
        return p("events_per_month") * p("cost_per_event_brl") * 12
    if kind == "lost_revenue":
        return (
            p("opportunities_per_year") * p("loss_rate_gap") * p("average_ticket_brl")
            * p("gross_margin")
        )
    if kind == "fixed":
        return p("annual_cost_brl")
    raise ValueError(f"unknown type '{kind}' (use one of {', '.join(FORMULAS)})")


def compute(doc: dict[str, Any]) -> dict[str, Any]:
    rows = []
    totals = {s: 0.0 for s in SCENARIOS}
    for b in doc.get("bottlenecks", []):
        costs = {s: round(annual_cost(b["type"], b.get("params", {}), s), 2) for s in SCENARIOS}
        for s in SCENARIOS:
            totals[s] += costs[s]
        if not costs["conservative"] <= costs["base"] <= costs["optimistic"]:
            warn = "cenários fora de ordem (esperado conservador ≤ base ≤ otimista)"
        else:
            warn = None
        rows.append({
            "id": b["id"],
            "name": b.get("name", b["id"]),
            "type": b["type"],
            "formula": FORMULAS[b["type"]],
            "annual_cost_brl": costs,
            "sources": b.get("sources", {}),
            "warning": warn,
        })
    return {"bottlenecks": rows, "total_annual_cost_brl": {s: round(v, 2) for s, v in totals.items()}}


def brl(v: float) -> str:
    s = f"{v:,.0f}".replace(",", ".")
    return f"R$ {s}"


def to_markdown(result: dict[str, Any]) -> str:
    lines = [
        "| Gargalo | Fórmula | Conservador | Base | Otimista |",
        "|---|---|---:|---:|---:|",
    ]
    for r in result["bottlenecks"]:
        c = r["annual_cost_brl"]
        lines.append(
            f"| {r['name']} | {r['formula']} | {brl(c['conservative'])} | {brl(c['base'])} | {brl(c['optimistic'])} |"
        )
    t = result["total_annual_cost_brl"]
    lines.append(f"| **Total anual** | | **{brl(t['conservative'])}** | **{brl(t['base'])}** | **{brl(t['optimistic'])}** |")
    warnings = [f"- {r['name']}: {r['warning']}" for r in result["bottlenecks"] if r["warning"]]
    missing = [r["name"] for r in result["bottlenecks"] if not r["sources"]]
    if warnings:
        lines += ["", "Avisos:", *warnings]
    if missing:
        lines += ["", "Sem fonte declarada (marque como ~estimativa): " + ", ".join(missing)]
    return "\n".join(lines)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("input", help="JSON file with bottlenecks, or - for stdin")
    ap.add_argument("--json", action="store_true", help="print JSON instead of markdown")
    args = ap.parse_args(argv)
    raw = sys.stdin.read() if args.input == "-" else open(args.input, encoding="utf-8").read()
    result = compute(json.loads(raw))
    print(json.dumps(result, ensure_ascii=False, indent=2) if args.json else to_markdown(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
