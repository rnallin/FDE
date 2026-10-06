import json

import click

from .llm_client import MockLLM
from .pipeline import run_pipeline


@click.command()
@click.option(
    "--input",
    default="../../shared/cases/orders.csv",
    help="Path to the orders CSV file.",
)
@click.option(
    "--llm",
    default="mock",
    type=click.Choice(["mock", "openai"]),
    help="Which LLM client to use for ambiguous orders.",
)
@click.option(
    "--value-threshold",
    default=20000.0,
    type=float,
    help="Dollar threshold above which approval is required.",
)
@click.option(
    "--dry-run",
    is_flag=True,
    default=True,
    help="Print the routing plan without taking action.",
)
def main(input: str, llm: str, value_threshold: float, dry_run: bool) -> None:
    if llm == "openai":
        from .llm_client import OpenAIClient

        client = OpenAIClient()
    else:
        client = MockLLM()

    results = run_pipeline(input, client, value_threshold)
    print(json.dumps(results, indent=2))

    if not dry_run:
        print(f"Routed {len(results)} orders.")
    else:
        print("Dry run: no actions taken.")


if __name__ == "__main__":
    main()
