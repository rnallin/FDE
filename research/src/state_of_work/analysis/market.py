"""Market sizing from the RAIS establishment microdata (CNAE 6920-6/01)."""

from __future__ import annotations

from dataclasses import dataclass

import duckdb


@dataclass(frozen=True)
class Market:
    declarants: int
    with_employees: int
    employees: int
    with_10_plus: int
    employees_10_plus: int


def accounting_market(con: duckdb.DuckDBPyConnection) -> Market:
    row = con.sql(
        """
        SELECT count(*),
               count(*) FILTER (WHERE vinculos_ativos > 0),
               coalesce(sum(vinculos_ativos), 0),
               count(*) FILTER (WHERE vinculos_ativos >= 10),
               coalesce(sum(vinculos_ativos) FILTER (WHERE vinculos_ativos >= 10), 0)
        FROM rais_estab_contabil
        """
    ).fetchall()[0]
    return Market(*(int(v) for v in row))
