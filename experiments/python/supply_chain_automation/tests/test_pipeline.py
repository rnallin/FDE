from pathlib import Path

from src.llm_client import MockLLM
from src.pipeline import Order, classify_order, load_orders, run_pipeline

ORDERS_CSV = Path(__file__).resolve().parents[4] / "shared" / "cases" / "orders.csv"


def test_load_orders():
    orders = load_orders(str(ORDERS_CSV))
    assert len(orders) == 10
    assert orders[0].order_id == "ORD-001"


def test_high_urgency_disruption_and_value():
    client = MockLLM()
    order = Order(
        order_id="ORD-TEST-1",
        customer="Test Co",
        region="EMEA",
        product_category="Electronics",
        quantity=100,
        value_usd=32000.0,
        order_date="2026-10-03",
        delivery_date="2026-10-05",
        disruption_flag="yes",
        notes="Component shortage announced by vendor",
    )
    result = classify_order(order, client)
    assert result["urgency"] == "high"
    assert result["route"] == "expedite"
    assert result["requires_approval"] is True


def test_low_urgency_no_disruption():
    client = MockLLM()
    order = Order(
        order_id="ORD-TEST-2",
        customer="Slow Co",
        region="North America",
        product_category="Electronics",
        quantity=100,
        value_usd=14000.0,
        order_date="2026-10-01",
        delivery_date="2026-10-18",
        disruption_flag="no",
        notes="Standard restock order",
    )
    result = classify_order(order, client)
    assert result["urgency"] == "low"
    assert result["route"] == "standard"
    assert result["requires_approval"] is False


def test_run_pipeline_end_to_end():
    results = run_pipeline(str(ORDERS_CSV))
    assert len(results) == 10
    # ORD-002 is a perishable order with a disruption and a tight window.
    ord_002 = next(r for r in results if r["order_id"] == "ORD-002")
    assert ord_002["urgency"] == "high"
    assert ord_002["route"] == "expedite"
    assert ord_002["requires_approval"] is True
