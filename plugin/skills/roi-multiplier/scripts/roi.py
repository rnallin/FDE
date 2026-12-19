#!/usr/bin/env python3
"""ROI, payback and result multipliers for an agent/automation proposal, in three scenarios.

Usage:
    python roi.py case.json            # markdown
    python roi.py case.json --json

Input (JSON). Any number may be a plain value or {"conservative","base","optimistic"}:
{
  "annual_bottleneck_cost_brl": {"conservative": 180000, "base": 260000, "optimistic": 390000},
  "capture_rate": {"conservative": 0.3, "base": 0.5, "optimistic": 0.65},
  "costs": {
    "one_time_brl": 25000,                 # implantação, integração, mudança
    "subscription_brl_month": 2500,        # plataforma
    "items_per_month": 1200,               # para custo de modelo
    "model_cost_brl_per_item": 0.04,       # tokens x preço, medido ou estimado
    "oversight_minutes_per_month": 600,    # aprovações e revisão humana
    "oversight_hourly_brl": 85,
    "other_recurring_brl_month": 0
  },
  "before_after": {                        # opcional: multiplicadores operacionais
    "cycle_time_days": {"before": 24, "after": 14},
    "items_per_fte_month": {"before": 400, "after": 950}
  }
}

You can pass the --json output of bottleneck-costing's cost_model.py as
annual_bottleneck_cost_brl by pointing "annual_bottleneck_cost_from" at that file.

Definitions (annual, year 1):
  benefit          = annual_bottleneck_cost * capture_rate
  recurring        = 12 * (subscription + items*model_cost + oversight_hours*hourly + other)
  net_annual       = benefit - recurring
  roi_year1        = (benefit - recurring - one_time) / (recurring + one_time)
  multiple         = benefit / (recurring + one_time)
  payback_months   = one_time / (net_annual / 12)    (None if net_annual <= 0)
Standard library only.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from typing import Any

SCENARIOS = ("conservative", "base", "optimistic")
# exceptions, oversight and new cases always remain: no scenario captures more
MAX_CAPTURE = 0.8
LABELS = {"conservative": "Conservador", "base": "Base", "optimistic": "Otimista"}


def pick(value: Any, scenario: str) -> float:
    if isinstance(value, dict):
        return float(value[scenario])
    return float(value)


def load_case(path: str) -> dict[str, Any]:
    raw = sys.stdin.read() if path == "-" else open(path, encoding="utf-8").read()
    case = json.loads(raw)
    src = case.get("annual_bottleneck_cost_from")
    if src and "annual_bottleneck_cost_brl" not in case:
        base_dir = os.path.dirname(os.path.abspath(path)) if path != "-" else os.getcwd()
        with open(os.path.join(base_dir, src), encoding="utf-8") as fh:
            case["annual_bottleneck_cost_brl"] = json.load(fh)["total_annual_cost_brl"]
    return case


def input_warnings(case: dict[str, Any]) -> list[str]:
    """Problems with the input that make the result unfit to publish."""
    captures = [pick(case["capture_rate"], s) for s in SCENARIOS]
    if not all(0 <= v <= 1 for v in captures):
        raise ValueError("capture_rate must be between 0 and 1")
    out = []
    if max(captures) > MAX_CAPTURE:
        out.append("taxa de captura acima de 0,8: exceções e supervisão sempre sobram")
    if captures != sorted(captures):
        out.append("taxas de captura fora de ordem (esperado conservador ≤ base ≤ otimista)")
    costs = case.get("costs", {})
    missing = [
        name
        for key, name in (
            ("one_time_brl", "implantação"),
            ("subscription_brl_month", "assinatura"),
            ("oversight_minutes_per_month", "supervisão humana"),
        )
        if key not in costs
    ]
    if missing:
        out.append(f"custo não informado, contado como zero: {', '.join(missing)}")
    return out


def compute(case: dict[str, Any]) -> dict[str, Any]:
    c = case.get("costs", {})
    out: dict[str, Any] = {
        "scenarios": {},
        "operational_multipliers": {},
        "warnings": input_warnings(case),
    }
    for s in SCENARIOS:
        benefit = pick(case["annual_bottleneck_cost_brl"], s) * pick(case["capture_rate"], s)
        monthly = (
            pick(c.get("subscription_brl_month", 0), s)
            + pick(c.get("items_per_month", 0), s) * pick(c.get("model_cost_brl_per_item", 0), s)
            + pick(c.get("oversight_minutes_per_month", 0), s) / 60 * pick(c.get("oversight_hourly_brl", 0), s)
            + pick(c.get("other_recurring_brl_month", 0), s)
        )
        recurring = 12 * monthly
        one_time = pick(c.get("one_time_brl", 0), s)
        invested = recurring + one_time
        net_annual = benefit - recurring
        out["scenarios"][s] = {
            "benefit_brl": round(benefit, 2),
            "recurring_cost_brl": round(recurring, 2),
            "one_time_brl": round(one_time, 2),
            "net_annual_brl": round(net_annual, 2),
            "roi_year1": round((benefit - invested) / invested, 3) if invested > 0 else None,
            "multiple": round(benefit / invested, 2) if invested > 0 else None,
            "payback_months": round(one_time / (net_annual / 12), 1) if net_annual > 0 else None,
        }
    for name, ba in (case.get("before_after") or {}).items():
        before, after = float(ba["before"]), float(ba["after"])
        if before > 0 and after > 0:
            # >1 always means "better": shorter times or higher throughput.
            lower_is_better = any(k in name for k in ("time", "days", "hours", "minutes", "cost"))
            factor = before / after if lower_is_better else after / before
            out["operational_multipliers"][name] = {"before": before, "after": after, "factor": round(factor, 2)}
    return out


def brl(v: float) -> str:
    return "R$ " + f"{v:,.0f}".replace(",", ".")


def dec(v: float, digits: int = 1) -> str:
    return f"{v:.{digits}f}".replace(".", ",")


def to_markdown(result: dict[str, Any]) -> str:
    rows = [
        ("Benefício anual", lambda r: brl(r["benefit_brl"])),
        ("Custo recorrente anual", lambda r: brl(r["recurring_cost_brl"])),
        ("Investimento inicial", lambda r: brl(r["one_time_brl"])),
        ("Benefício líquido anual", lambda r: brl(r["net_annual_brl"])),
        ("ROI ano 1", lambda r: f"{r['roi_year1'] * 100:.0f}%" if r["roi_year1"] is not None else "n/a"),
        ("Multiplicador", lambda r: f"{dec(r['multiple'])}x" if r["multiple"] is not None else "n/a"),
        ("Payback", lambda r: f"{dec(r['payback_months'])} meses" if r["payback_months"] is not None else "não se paga"),
    ]
    sc = result["scenarios"]
    lines = ["| | " + " | ".join(LABELS[s] for s in SCENARIOS) + " |", "|---|---:|---:|---:|"]
    for label, fmt in rows:
        lines.append(f"| {label} | " + " | ".join(fmt(sc[s]) for s in SCENARIOS) + " |")
    if result["operational_multipliers"]:
        lines += ["", "| Multiplicador operacional | Antes | Depois | Fator |", "|---|---:|---:|---:|"]
        for name, m in result["operational_multipliers"].items():
            lines.append(f"| {name} | {m['before']:g} | {m['after']:g} | {dec(m['factor'])}x |")
    if sc["conservative"]["net_annual_brl"] <= 0:
        lines += ["", "Atenção: no cenário conservador a solução não se paga. Não prometa retorno; proponha um piloto menor ou outra oportunidade."]
    lines += [f"\nAtenção: {w}." for w in result.get("warnings", [])]
    return "\n".join(lines)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("input", help="case JSON file, or - for stdin")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)
    result = compute(load_case(args.input))
    print(json.dumps(result, ensure_ascii=False, indent=2) if args.json else to_markdown(result))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
