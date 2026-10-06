import json

import click

from .mine import build_report, load_steps


@click.command()
@click.option(
    "--input",
    default="../../shared/cases/quote_process.csv",
    help="Path to the mined process CSV.",
)
def main(input: str) -> None:
    steps = load_steps(input)
    report = build_report(steps)
    print(json.dumps(report, indent=2, default=str))


if __name__ == "__main__":
    main()
