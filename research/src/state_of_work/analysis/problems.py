"""The candidate problems of the Contabilidade & BPO vertical, costed and ranked by the data.

Three hypotheses came from the brief (capital de giro, custo administrativo,
qualidade do reporte). One alternative (créditos tributários acumulados) is costed
the same way. A problem enters the top 3 only if its base-case benefit pays
for the platform (base multiple ≥ 1); the top 3 are then ranked by base-case
annual benefit per ICP company. A hypothesis that fails is reported as
discarded, with the reason.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field, replace

import duckdb

from state_of_work.analysis import costing as c
from state_of_work.analysis.costing import FORWARD, SCENARIOS, Assumption, PlatformCost

VIABLE_MULTIPLE = 1.0
STABILITY_YEARS = 7  # years shown in the "same method, other years" table


@dataclass
class GapSpec:
    """How a gap-based problem is costed: indicator, fallback peer level and R$ formula."""

    column: str
    second: str
    unit_cost_sql: str


@dataclass
class Problem:
    id: str
    title: str
    hypothesis: bool
    indicators: list[str]
    cost: dict[str, float]
    cost_method: str
    capture: dict[str, float]
    assumptions: list[Assumption]
    bucket: str
    solution: str
    steps: list[tuple[str, str]]
    skills: list[str]
    facts: dict[str, object] = field(default_factory=dict)
    benefit: dict[str, float] = field(default_factory=dict)
    roi: dict[str, dict[str, float | None]] = field(default_factory=dict)
    viable: bool = False
    rank: int | None = None
    sensitivity: dict[str, tuple[float, ...]] = field(default_factory=dict)
    capture_parts: dict[str, dict[str, float]] = field(default_factory=dict)
    gap: GapSpec | None = None


@dataclass
class Context:
    con: duckdb.DuckDBPyConnection
    year: int
    first: int
    last: int
    selic_pct: float
    selic_last_pct: float
    selic_months: int
    hourly: float
    platform: PlatformCost
    quality_years: tuple[int, int]

    @property
    def selic(self) -> float:
        return self.selic_pct / 100


def _round_k(v: float) -> float:
    """R$ to the nearest thousand: the data do not support more precision."""
    return float(round(v / 1000) * 1000)


def _round_100(v: float) -> float:
    """R$ to the nearest hundred, for costs of only a few hundred reais."""
    return float(round(v / 100) * 100)


def _gap_costs(ctx: Context, gap: GapSpec, *, cap: bool = True) -> c.GapResult:
    return c.gap_costs(ctx.con, gap.column, gap.second, ctx.year, gap.unit_cost_sql, cap=cap)


def _gap_facts(g: c.GapResult) -> dict[str, object]:
    return {
        "n_icp": g.n_band,
        "n_all": g.n_all,
        "mean_revenue_icp": g.mean_revenue_band,
        "share_with_gap": g.share_with_gap,
        "excess_mean": g.excess_mean,
        "aggregate_all": g.aggregate_all,
        "peer_levels": g.peer_levels,
        "cost_median": g.cost_band_median,
    }


def _selic_assumptions(ctx: Context) -> list[Assumption]:
    return [
        Assumption(
            "custo_capital_pct",
            f"Custo de capital anual = Selic média {ctx.first}–{ctx.last} (SGS 4189, média de"
            f" {ctx.selic_months} meses), % a.a.",
            round(ctx.selic_pct, 2),
            "bcb-sgs-4189",
            "%",
        )
    ]


def _target_assumption() -> Assumption:
    return Assumption(
        "alvo_benchmark",
        "Alvo por cenário: conservador = P75 do grupo de pares (sair do pior quartil), base = P50,"
        " otimista = P25 (melhor quartil). O valor é o quantil do cenário base",
        0.5,
        "cvm-dfp (percentis calculados no DuckDB)",
        "quantil",
    )


def _icp_assumption(ctx: Context, g: c.GapResult) -> Assumption:
    return Assumption(
        "empresa_referencia_receita",
        f"Receita líquida média das companhias de porte médio (R$ 4,8 mi a 300 mi) em {ctx.year},"
        f" n = {g.n_band}, R$",
        round(g.mean_revenue_band, -3),
        "cvm-dfp",
        "R$",
    )


def capital_de_giro(ctx: Context) -> Problem:
    gap = GapSpec("pmr_dias", "sector", f"excess * revenue / 365 * {ctx.selic}")
    g = _gap_costs(ctx, gap)
    capture = {"conservative": 0.20, "base": 0.35, "optimistic": 0.50}
    return Problem(
        id="capital_de_giro",
        title="Capital de giro parado em contas a receber",
        hypothesis=True,
        indicators=["pmr_dias", "pmp_dias", "pme_dias", "ciclo_caixa_dias"],
        cost={s: _round_k(v) for s, v in g.cost_band_mean.items()},
        cost_method=(
            "Para cada companhia de porte médio do último exercício: dias de PMR acima do alvo do"
            " seu grupo de pares (setor × porte, ou setor, com n ≥ 10) × receita anual ÷ 365 ×"
            " custo de capital (Selic média). PMR limitado ao P90 dos pares. Valor = média por"
            " companhia de porte médio, incluindo as que não têm excesso. É custo financeiro"
            " anual; o caixa liberado uma única vez não é somado."
        ),
        capture=capture,
        assumptions=[
            _target_assumption(),
            *_selic_assumptions(ctx),
            _icp_assumption(ctx, g),
            *c.ranged(
                "captura_capital_giro",
                "Fração do excesso de PMR eliminada no ano 1 por cobrança, faturamento e"
                " conciliação automatizados",
                capture,
                FORWARD,
            ),
        ],
        bucket="agent",
        solution=(
            "Agente de contas a receber que concilia recebimentos com títulos, prioriza a cobrança"
            " pelo risco de atraso, prepara lembretes e propostas de acordo e aponta faturas"
            " emitidas com atraso ou erro. A régua de cobrança é código; acordos, descontos e"
            " baixas passam por aprovação humana."
        ),
        steps=[
            ("Conciliar extrato bancário com títulos em aberto", "plain_code"),
            ("Enviar lembretes da régua de cobrança", "plain_code"),
            ("Priorizar a carteira pelo risco de atraso e montar a fila do dia", "agent"),
            (
                "Ler respostas de clientes e classificar (promessa, contestação, erro de fatura)",
                "agent",
            ),
            ("Aprovar acordos, descontos e baixas", "human"),
            ("Relatório manual de aging em planilha", "delete"),
        ],
        skills=["accounting-close-audit", "bottleneck-costing", "roi-multiplier"],
        facts=_gap_facts(g),
        gap=gap,
    )


def custo_administrativo(ctx: Context) -> Problem:
    gap = GapSpec("ga_receita_pct", "size_band", "excess / 100 * revenue")
    g = _gap_costs(ctx, gap)
    share = {"conservative": 0.10, "base": 0.15, "optimistic": 0.20}
    automatable = {"conservative": 0.25, "base": 0.35, "optimistic": 0.50}
    capture = {s: round(share[s] * automatable[s], 4) for s in SCENARIOS}
    return Problem(
        id="custo_administrativo",
        title="Custo administrativo acima dos pares",
        hypothesis=True,
        indicators=["ga_receita_pct"],
        cost={s: _round_k(v) for s, v in g.cost_band_mean.items()},
        cost_method=(
            "Para cada companhia de porte médio do último exercício: pontos percentuais de"
            " G&A/receita acima do alvo do grupo de pares (setor × porte com n ≥ 10; senão, porte)"
            " ÷ 100 × receita anual. G&A/receita limitado ao P90 dos pares. Valor = média por"
            " companhia de porte médio, incluindo as que não têm excesso. A taxa de captura"
            " aplica só a parte de back-office financeiro e contábil desse excesso."
        ),
        capture=capture,
        assumptions=[
            _target_assumption(),
            _icp_assumption(ctx, g),
            *c.ranged(
                "ga_parcela_backoffice",
                "Parcela do excesso de G&A que é trabalho de back-office financeiro e contábil",
                share,
                FORWARD,
            ),
            *c.ranged(
                "ga_parcela_automatizavel",
                "Parcela desse trabalho que o agente elimina no ano 1",
                automatable,
                FORWARD,
            ),
        ],
        bucket="agent",
        solution=(
            "Agente de back-office contábil que recebe e classifica documentos, propõe lançamentos"
            " e conciliações, prepara o fechamento e só escala exceções. Regras fixas viram código;"
            " a classificação de documentos e exceções fica com o agente; aprovação de"
            " lançamentos relevantes e pagamentos fica com humanos."
        ),
        steps=[
            ("Receber e indexar documentos (NF, boletos, extratos)", "plain_code"),
            ("Classificar documentos e propor o lançamento contábil", "agent"),
            ("Conciliações entre ERP, banco e subledgers", "plain_code"),
            ("Investigar divergências e montar o dossiê da exceção", "agent"),
            ("Aprovar lançamentos relevantes e pagamentos", "human"),
            ("Retrabalho de redigitação entre sistemas", "delete"),
        ],
        skills=["accounting-close-audit", "bottleneck-costing", "roi-multiplier"],
        facts=_gap_facts(g),
        gap=gap,
        capture_parts={"parcela_backoffice": share, "parcela_automatizavel": automatable},
    )


def creditos_tributarios(ctx: Context) -> Problem:
    gap = GapSpec("tributos_recuperar_dias", "sector", f"excess * revenue / 365 * {ctx.selic}")
    g = _gap_costs(ctx, gap)
    capture = {"conservative": 0.10, "base": 0.20, "optimistic": 0.30}
    return Problem(
        id="creditos_tributarios",
        title="Créditos tributários acumulados",
        hypothesis=False,
        indicators=["tributos_recuperar_dias"],
        cost={s: _round_k(v) for s, v in g.cost_band_mean.items()},
        cost_method=(
            "Para cada companhia de porte médio do último exercício: dias de receita em tributos a"
            " recuperar (circulante) acima do alvo do grupo de pares (setor × porte, ou setor, com"
            " n ≥ 10) × receita anual ÷ 365 × custo de capital (Selic média). Indicador limitado"
            " ao P90 dos pares. Valor = média por companhia de porte médio que informa a conta,"
            " incluindo as que não têm excesso. É custo financeiro anual; o crédito monetizado uma"
            " única vez não é somado."
        ),
        capture=capture,
        assumptions=[
            _target_assumption(),
            *_selic_assumptions(ctx),
            _icp_assumption(ctx, g),
            *c.ranged(
                "captura_creditos",
                "Fração do excesso de créditos monetizada no ano 1 (compensação, ressarcimento,"
                " transferência) por apuração e revisão de créditos automatizadas",
                capture,
                FORWARD,
            ),
        ],
        bucket="agent",
        solution=(
            "Agente fiscal que cruza notas, apurações e saldos para achar créditos não"
            " aproveitados, monta o dossiê de compensação ou ressarcimento e acompanha os"
            " pedidos. Na transição CBS/IBS (2026–2033), mantém os dois regimes de crédito"
            " conciliados. Pedidos à Receita e às Fazendas são assinados e enviados por"
            " humanos."
        ),
        steps=[
            ("Cruzar NF-e, SPED e apuração para listar créditos", "plain_code"),
            (
                "Avaliar se o crédito é aproveitável e a via (compensar, ressarcir, transferir)",
                "agent",
            ),
            ("Montar o dossiê e o pedido", "agent"),
            ("Assinar e transmitir pedidos ao fisco", "human"),
            ("Planilhas paralelas de controle de créditos", "delete"),
        ],
        skills=["accounting-close-audit", "bottleneck-costing", "roi-multiplier"],
        facts=_gap_facts(g),
        gap=gap,
    )


def qualidade_reporte(ctx: Context) -> Problem:
    q0, q1 = ctx.quality_years
    mean_reap, share_dfp, n = c.restatement_rate(ctx.con, q0, q1)
    hours = {"conservative": 24.0, "base": 40.0, "optimistic": 80.0}
    capture = {"conservative": 0.30, "base": 0.50, "optimistic": 0.70}
    cost = {s: _round_100(mean_reap * hours[s] * ctx.hourly) for s in SCENARIOS}
    return Problem(
        id="qualidade_reporte",
        title="Qualidade do reporte",
        hypothesis=True,
        indicators=["reapresentacao_pct", "prazo_dfp_dias", "secoes_modificadas"],
        cost=cost,
        cost_method=(
            f"Documentos reapresentados por companhia de porte médio e ano ({q0}–{q1}, média) ×"
            " horas de retrabalho por reapresentação × custo-hora do contador (salário de admissão"
            " mediano do Novo CAGED 2025 × (1 + encargos) ÷ 160 h)."
        ),
        capture=capture,
        assumptions=[
            Assumption(
                "reapresentacoes_por_ano",
                f"Documentos (DFP + ITR) reapresentados por companhia de porte médio por ano,"
                f" média {q0}–{q1} (n = {n}, uma companhia por ano)",
                round(mean_reap, 3),
                "cvm-dfp; cvm-itr",
                "docs/ano",
            ),
            *c.ranged(
                "horas_por_reapresentacao",
                "Horas de retrabalho por reapresentação",
                hours,
                FORWARD,
                "h",
            ),
            Assumption(
                "custo_hora_contador",
                "Custo-hora do contador, R$/h",
                round(ctx.hourly, 2),
                "mte-novo-caged; encargos de 80% e 160 h/mês (premissa)",
                "R$/h",
            ),
            *c.ranged(
                "captura_reapresentacao", "Fração das reapresentações evitada", capture, FORWARD
            ),
        ],
        bucket="agent",
        solution=(
            "Agente de pré-fechamento que confere as demonstrações contra o razão e o período"
            " anterior antes da entrega à CVM e acompanha o calendário regulatório."
        ),
        steps=[
            ("Checagens de consistência entre demonstrações e razão", "plain_code"),
            ("Revisar notas explicativas contra mudanças do período", "agent"),
            ("Aprovar e assinar a entrega", "human"),
        ],
        skills=["accounting-close-audit"],
        facts={"restated_docs_per_year": mean_reap, "dfp_restated_share": share_dfp, "n": n},
    )


CANDIDATES: tuple[Callable[[Context], Problem], ...] = (
    capital_de_giro,
    custo_administrativo,
    qualidade_reporte,
    creditos_tributarios,
)


def _sensitivity(p: Problem, ctx: Context) -> dict[str, tuple[float, ...]]:
    """Mean base multiple when one premise changes: ``premise id -> (low[, high])``."""
    if not p.gap:
        return {}
    invested = ctx.platform.first_year
    base_cost, base_capture = p.cost["base"], p.capture["base"]

    def multiple(cost: float = base_cost, capture: float = base_capture) -> float:
        return cost * capture / invested

    other = "sector" if p.gap.second == "size_band" else "size_band"
    peers = _gap_costs(ctx, replace(p.gap, second=other)).cost_band_mean["base"]
    uncapped = _gap_costs(ctx, p.gap, cap=False).cost_band_mean["base"]
    out: dict[str, tuple[float, ...]] = {
        "base": (multiple(),),
        "alvo": (multiple(p.cost["conservative"]), multiple(p.cost["optimistic"])),
        "captura": (
            multiple(capture=p.capture["conservative"]),
            multiple(capture=p.capture["optimistic"]),
        ),
        "plataforma": (multiple() / 2, multiple() * 2),
        "pares": (multiple(peers),),
        "sem_corte": (multiple(uncapped),),
    }
    for name, part in p.capture_parts.items():
        out[name] = tuple(
            multiple(capture=base_capture * part[s] / part["base"])
            for s in ("conservative", "optimistic")
        )
    if p.id != "custo_administrativo":
        out["selic"] = (multiple(base_cost * ctx.selic_last_pct / ctx.selic_pct),)
    return out


def evaluate(ctx: Context) -> list[Problem]:
    """Cost every candidate, compute ROI, apply the viability rule and rank."""
    problems = [build(ctx) for build in CANDIDATES]
    for p in problems:
        p.benefit = {s: p.cost[s] * p.capture[s] for s in SCENARIOS}
        p.roi = {s: c.roi(p.benefit[s], ctx.platform) for s in SCENARIOS}
        p.sensitivity = _sensitivity(p, ctx)
        if p.gap:
            gap = p.gap
            p.facts["spread"] = c.sector_spread(ctx.con, gap.column, ctx.year)
            # the last year comes last: gap_distribution reads the view it leaves behind
            p.facts["by_year"] = c.yearly_costs(
                ctx.con,
                gap.column,
                gap.second,
                gap.unit_cost_sql,
                range(max(ctx.first, ctx.year - STABILITY_YEARS + 1), ctx.year + 1),
            )
            p.facts |= c.gap_distribution(ctx.con, gap.column, p.capture, ctx.platform.first_year)
            median = p.facts["cost_median"]
            p.facts["median_multiple"] = {
                s: round(median[s] * p.capture[s] / ctx.platform.first_year, 2) for s in SCENARIOS
            }
            rest = p.facts["cost_without_top5"]
            p.facts["multiple_without_top5"] = {
                s: round(rest[s] * p.capture[s] / ctx.platform.first_year, 2) for s in SCENARIOS
            }
            p.facts["payback_ramp"] = {
                s: c.payback_with_ramp(p.benefit[s], ctx.platform) for s in SCENARIOS
            }
        known = {a.text for a in p.assumptions}
        p.assumptions += [a for a in ctx.platform.assumptions() if a.text not in known]
        p.viable = bool(p.roi["base"]["multiple"] >= VIABLE_MULTIPLE)
    chosen = sorted((p for p in problems if p.viable), key=lambda p: -p.benefit["base"])[:3]
    for i, p in enumerate(chosen, start=1):
        p.rank = i
    return problems
