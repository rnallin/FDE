from __future__ import annotations

import csv
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class Step:
    step_id: int
    name: str
    system: str
    owner: str
    typical_time_minutes: int
    loops_back_to: int | None
    bucket: str

    @classmethod
    def from_row(cls, row: dict[str, str]) -> Step:
        loops = row.get("loops_back_to", "").strip()
        return cls(
            step_id=int(row["step_id"]),
            name=row["step_name"],
            system=row["system"],
            owner=row["owner"],
            typical_time_minutes=int(row["typical_time_minutes"]),
            loops_back_to=int(loops) if loops else None,
            bucket=row["bucket"],
        )


def load_steps(path: str) -> list[Step]:
    with open(path, newline="") as f:
        reader = csv.DictReader(f)
        return [Step.from_row(row) for row in reader]


def find_loops(steps: list[Step]) -> list[dict[str, Any]]:
    """Return every loop edge: step -> the step it sends work back to."""
    by_id = {s.step_id: s for s in steps}
    loops = []
    for step in steps:
        if step.loops_back_to is not None:
            target = by_id.get(step.loops_back_to)
            loops.append(
                {
                    "from_step": step.step_id,
                    "from_name": step.name,
                    "to_step": step.loops_back_to,
                    "to_name": target.name if target else "unknown",
                }
            )
    return loops


def bucket_summary(steps: list[Step]) -> dict[str, dict[str, int]]:
    counts: dict[str, int] = {}
    minutes: dict[str, int] = {}
    for step in steps:
        counts[step.bucket] = counts.get(step.bucket, 0) + 1
        minutes[step.bucket] = minutes.get(step.bucket, 0) + step.typical_time_minutes
    return {"step_counts": counts, "time_minutes": minutes}


def process_metrics(steps: list[Step]) -> dict[str, Any]:
    loops = find_loops(steps)
    loop_targets = {loop["to_step"] for loop in loops}
    summary = bucket_summary(steps)
    automatable = summary["step_counts"].get("plain_code", 0) + summary["step_counts"].get(
        "agent", 0
    )
    total = len(steps)
    return {
        "total_steps": total,
        "loop_edges": len(loops),
        "loop_targets": len(loop_targets),
        "automatable_steps": automatable,
        "human_steps": summary["step_counts"].get("human", 0),
        "delete_candidates": summary["step_counts"].get("delete", 0),
        "straight_through_rate": round(automatable / total * 100) if total else 0,
        "total_minutes": sum(s.typical_time_minutes for s in steps),
        "minutes_by_bucket": summary["time_minutes"],
        "steps_by_bucket": summary["step_counts"],
    }


def build_report(steps: list[Step]) -> dict[str, Any]:
    metrics = process_metrics(steps)
    loops = find_loops(steps)
    return {
        "metrics": metrics,
        "loops": loops,
        "top_time_sinks": sorted(
            (s for s in steps if s.bucket == "human"),
            key=lambda s: s.typical_time_minutes,
            reverse=True,
        ),
    }
