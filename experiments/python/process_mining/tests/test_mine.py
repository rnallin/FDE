from pathlib import Path

from src.mine import (
    bucket_summary,
    build_report,
    find_loops,
    load_steps,
    process_metrics,
)

CSV = Path(__file__).resolve().parents[4] / "shared" / "cases" / "quote_process.csv"


def test_load_steps():
    steps = load_steps(str(CSV))
    assert len(steps) == 20
    assert steps[0].name == "Build quote"


def test_find_loops_returns_seven_edges():
    steps = load_steps(str(CSV))
    loops = find_loops(steps)
    assert len(loops) == 7
    targets = {loop["to_step"] for loop in loops}
    assert targets == {1, 5, 10, 17}


def test_bucket_summary_counts():
    steps = load_steps(str(CSV))
    summary = bucket_summary(steps)
    assert summary["step_counts"]["plain_code"] == 11
    assert summary["step_counts"]["agent"] == 3
    assert summary["step_counts"]["human"] == 5
    assert summary["step_counts"]["delete"] == 1


def test_process_metrics():
    steps = load_steps(str(CSV))
    metrics = process_metrics(steps)
    assert metrics["total_steps"] == 20
    assert metrics["loop_edges"] == 7
    assert metrics["automatable_steps"] == 14
    assert metrics["human_steps"] == 5
    assert metrics["straight_through_rate"] == 70


def test_build_report_lists_loops_and_sinks():
    steps = load_steps(str(CSV))
    report = build_report(steps)
    assert len(report["loops"]) == 7
    assert report["top_time_sinks"][0].name == "Negotiate terms"
