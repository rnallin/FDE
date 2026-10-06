from __future__ import annotations

import csv
from dataclasses import dataclass
from datetime import date
from typing import Any

from .llm_client import LLMClient, MockLLM


@dataclass(frozen=True)
class Order:
    order_id: str
    customer: str
    region: str
    product_category: str
    quantity: int
    value_usd: float
    order_date: str
    delivery_date: str
    disruption_flag: str
    notes: str

    @classmethod
    def from_row(cls, row: dict[str, str]) -> Order:
        return cls(
            order_id=row["order_id"],
            customer=row["customer"],
            region=row["region"],
            product_category=row["product_category"],
            quantity=int(row["quantity"]),
            value_usd=float(row["value_usd"]),
            order_date=row["order_date"],
            delivery_date=row["delivery_date"],
            disruption_flag=row["disruption_flag"],
            notes=row["notes"],
        )


def _rule_urgency(order: Order) -> tuple[str, bool]:
    """Return rule-based urgency and whether we are confident in that answer."""
    order_dt = date.fromisoformat(order.order_date)
    delivery_dt = date.fromisoformat(order.delivery_date)
    lead_days = (delivery_dt - order_dt).days

    if order.disruption_flag == "yes":
        return "high", True
    if order.product_category == "Perishables" and lead_days <= 2:
        return "high", True
    if order.value_usd < 15000 and lead_days >= 10 and order.disruption_flag == "no":
        return "low", True
    return "medium", False


def classify_order(
    order: Order,
    llm_client: LLMClient,
    value_threshold: float = 20000.0,
) -> dict[str, Any]:
    rule_urgency, confident = _rule_urgency(order)
    urgency = rule_urgency if confident else llm_client.assess_urgency(order.__dict__)

    if urgency == "high":
        route = "expedite"
    elif urgency == "medium":
        route = "standard_review"
    else:
        route = "standard"

    requires_approval = (
        order.value_usd >= value_threshold
        or order.disruption_flag == "yes"
        or urgency == "high"
    )

    return {
        "order_id": order.order_id,
        "urgency": urgency,
        "route": route,
        "requires_approval": requires_approval,
        "value_usd": order.value_usd,
        "notes": order.notes,
    }


def load_orders(path: str) -> list[Order]:
    with open(path, newline="") as f:
        reader = csv.DictReader(f)
        return [Order.from_row(row) for row in reader]


def run_pipeline(
    input_path: str,
    llm_client: LLMClient | None = None,
    value_threshold: float = 20000.0,
) -> list[dict[str, Any]]:
    if llm_client is None:
        llm_client = MockLLM()
    orders = load_orders(input_path)
    return [classify_order(order, llm_client, value_threshold) for order in orders]
