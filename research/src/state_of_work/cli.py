"""Command line: ``uv run sow build contabilidade``.

The process re-executes itself under ``python -I`` (isolated mode) so code that
reads downloaded data never picks modules from the current directory or from
PYTHON* environment variables.
"""

from __future__ import annotations

import argparse
import os
import sys
import time

from state_of_work.config import FIRST_YEAR, LAST_YEAR, Paths

VERTICALS = ("contabilidade",)


def _ensure_isolated(argv: list[str]) -> None:
    if sys.flags.isolated or os.environ.get("SOW_NO_REEXEC") == "1":
        return
    os.execv(sys.executable, [sys.executable, "-I", "-m", "state_of_work", *argv])  # noqa: S606


def _cmd_fetch(args: argparse.Namespace) -> int:
    from state_of_work.ingest.catalog import all_files, fetch_all

    fetch_all(Paths(), all_files(range(args.first, args.last + 1)), refresh=args.refresh)
    return 0


def _cmd_stage(args: argparse.Namespace) -> int:
    from state_of_work.transform.pipeline import stage_all

    stage_all(Paths(), range(args.first, args.last + 1))
    return 0


def _cmd_build(args: argparse.Namespace) -> int:
    from state_of_work.ingest.catalog import all_files, fetch_all
    from state_of_work.report.build import build_report
    from state_of_work.transform.pipeline import stage_all

    paths = Paths()
    years = range(args.first, args.last + 1)
    t0 = time.monotonic()
    if not args.offline:
        fetch_all(paths, all_files(years), refresh=args.refresh)
    stage_all(paths, years)
    outputs = build_report(paths, vertical=args.vertical, first=args.first, last=args.last)
    for p in outputs:
        print(f"[saída] {p.relative_to(paths.root)}")
    print(f"[ok] {time.monotonic() - t0:.0f}s")
    return 0


def parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(prog="sow", description="Motor de evidências State of Work")
    sub = ap.add_subparsers(dest="cmd", required=True)

    def years(p: argparse.ArgumentParser) -> None:
        p.add_argument("--first", type=int, default=FIRST_YEAR)
        p.add_argument("--last", type=int, default=LAST_YEAR)

    p_fetch = sub.add_parser("fetch", help="baixa as fontes (idempotente, com sha256)")
    years(p_fetch)
    p_fetch.add_argument("--refresh", action="store_true", help="baixa de novo mesmo com cache")
    p_fetch.set_defaults(func=_cmd_fetch)

    p_stage = sub.add_parser("stage", help="padroniza os brutos em Parquet")
    years(p_stage)
    p_stage.set_defaults(func=_cmd_stage)

    p_build = sub.add_parser("build", help="baixa, padroniza, analisa e gera o relatório")
    p_build.add_argument("vertical", choices=VERTICALS)
    years(p_build)
    p_build.add_argument("--offline", action="store_true", help="não baixa nada; usa o cache")
    p_build.add_argument("--refresh", action="store_true")
    p_build.set_defaults(func=_cmd_build)
    return ap


def main(argv: list[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    _ensure_isolated(argv)
    args = parser().parse_args(argv)
    return int(args.func(args))


if __name__ == "__main__":
    sys.exit(main())
