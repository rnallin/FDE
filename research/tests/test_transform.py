from __future__ import annotations

from pathlib import Path

import duckdb
import pytest

from state_of_work.analysis import costing, market
from state_of_work.transform import cvm, public


@pytest.fixture
def con() -> duckdb.DuckDBPyConnection:
    return duckdb.connect()


def test_accounts_keep_latest_year_known_accounts_and_scale(con, fixtures: Path) -> None:
    raw = cvm.read_cvm_csv((fixtures / "dfp_cia_aberta_DRE_con_2025.csv").read_bytes())
    rows = cvm.accounts_table(con, raw, "DRE", True).to_pylist()
    values = {(r["cnpj"][:2], r["cd_conta"]): r["value_brl"] for r in rows}
    assert values == {
        ("90", "3.01"): 100_000_000.0,  # MIL → x1000, only ÚLTIMO
        ("90", "3.04.02"): -12_000_000.0,
        ("92", "3.01"): 5_000_000.0,  # UNIDADE stays as is
    }
    assert rows[0]["ds_conta"] == "Receita de Venda de Bens e/ou Serviços"  # latin-1 decoded


def test_filings_keep_every_version(con, fixtures: Path) -> None:
    raw = cvm.read_cvm_csv((fixtures / "dfp_cia_aberta_2025.csv").read_bytes())
    rows = cvm.filings_table(con, raw, "DFP").to_pylist()
    assert [(r["versao"], r["dt_receb"].isoformat()) for r in rows] == [
        (1, "2026-03-20"),
        (2, "2026-06-01"),
    ]


def test_auditor_reports_exclude_board_statements(con, fixtures: Path) -> None:
    raw = cvm.read_cvm_csv((fixtures / "dfp_cia_aberta_parecer_2025.csv").read_bytes())
    rows = cvm.auditor_reports_table(con, raw).to_pylist()
    assert [(r["tp_relat_aud"], r["num_item"]) for r in rows] == [("Com Ressalva", 2)]


def test_companies_prefer_active_registration_and_drop_personal_data(con, fixtures: Path) -> None:
    raw = cvm.read_cvm_csv((fixtures / "cad_cia_aberta.csv").read_bytes(), cvm.CAD_COLUMNS)
    table = cvm.companies_table(con, raw)
    rows = {r["cnpj"]: r for r in table.to_pylist()}
    assert rows["90.000.000/0001-00"]["sit"] == "ATIVO"
    text = repr(table.to_pylist())
    assert "PESSOA INVENTADA" not in text
    assert "exemplo.invalid" not in text


def test_missing_column_is_an_error(fixtures: Path) -> None:
    with pytest.raises(ValueError, match="missing columns"):
        cvm.read_cvm_csv((fixtures / "cad_cia_aberta.csv").read_bytes(), ["NOPE"])


def test_selic_json(fixtures: Path, tmp_path: Path) -> None:
    rows = public.selic_table(fixtures / "selic.json").to_pylist()
    assert [(r["month"].isoformat(), r["selic_pct"]) for r in rows] == [
        ("2025-01-01", 12.25),
        ("2025-02-01", 13.25),
    ]
    bad = tmp_path / "bad.json"
    bad.write_text('[{"data":"01/01/2025","valor":"1225"}]', encoding="utf-8")
    with pytest.raises(ValueError, match="implausible"):
        public.selic_table(bad)


def test_caged_wages_filter_dismissals_hourly_pay_and_part_time(con, fixtures: Path) -> None:
    con.register("caged_contabil", public.caged_table(con, fixtures / "CAGEDMOV202501.txt"))
    wages = costing.accounting_wages(con)
    assert set(wages) == {"252210", "413110"}  # 514320 works in the firm but is not accounting
    assert (wages["252210"].n, wages["252210"].p50) == (3, 5000.0)
    assert wages["413110"].p50 == 2200.5
    offices = costing.accounting_wages(con, offices_only=True)
    assert (offices["252210"].n, offices["252210"].p50) == (2, 4500.0)


def test_rais_market_counts_only_accounting_establishments(con, fixtures: Path) -> None:
    table = public.rais_estab_table(con, fixtures / "RAIS_ESTAB_PUB.COMT")
    con.register("rais_estab_contabil", table)
    assert market.accounting_market(con) == market.Market(
        declarants=3, with_employees=2, employees=15, with_10_plus=1, employees_10_plus=12
    )
