"""PT-BR Markdown of the State of Work report.

Prose is templated; every number comes from ``Facts`` (computed in SQL) through
the formatters below. No sentence is written by a model.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from decimal import ROUND_HALF_UP, Decimal
from itertools import pairwise
from typing import TYPE_CHECKING

from state_of_work.analysis.classify import THEMES
from state_of_work.analysis.costing import (
    FORWARD,
    ICP_BAND,
    RAMP_MONTHS,
    SCENARIO_LABEL,
    SCENARIOS,
    Assumption,
)
from state_of_work.analysis.indicators import INDICATORS, MIN_N, size_band_label
from state_of_work.analysis.problems import Problem
from state_of_work.analysis.warehouse import ALL

if TYPE_CHECKING:
    from state_of_work.report.build import Facts

BUCKET_LABEL = {
    "delete": "eliminar",
    "plain_code": "código",
    "agent": "agente",
    "human": "humano",
}
QUALITY_ID = "qualidade_reporte"


# ---------------------------------------------------------------------------
# Formatters (pt-BR)
# ---------------------------------------------------------------------------


def num(v: float, digits: int = 1) -> str:
    """Round half up, as readers do by hand (5,25 → 5,3), with pt-BR separators."""
    quantum = Decimal(1).scaleb(-digits)
    s = f"{Decimal(repr(round(v, 10))).quantize(quantum, ROUND_HALF_UP):,}"
    if float(s.replace(",", "")) == 0:
        s = s.lstrip("-")
    return s.replace(",", "_").replace(".", ",").replace("_", ".")


def brl(v: float) -> str:
    sign = "-" if v < 0 else ""
    a = abs(v)
    if round(a / 1e6, 1) >= 1000:
        return f"{sign}R$ {num(a / 1e9)} bi"
    if round(a / 1e3) >= 1000:
        return f"{sign}R$ {num(a / 1e6)} mi"
    if a >= 10_000:
        return f"{sign}R$ {num(a / 1e3, 0)} mil"
    if a >= 1000:
        return f"{sign}R$ {num(a / 1e3)} mil".replace(",0 mil", " mil")
    return f"{sign}R$ {num(a, 0)}"


def pct(share: float, digits: int = 0) -> str:
    return f"{num(share * 100, digits)}%"


def mult(v: float) -> str:
    """One decimal, but never "1,0×" for something that does not pay for itself."""
    if v < 1 and num(v) == "1,0":
        return f"{num(min(v, 0.99), 2)}×"
    return f"{num(v)}×"


def capture(share: float) -> str:
    """Capture rate with the digits needed to redo the multiplication (5,25%)."""
    return pct(share, 1 if abs(share * 1000 - round(share * 1000)) < 1e-6 else 2)


def payback(months: float | None, digits: int = 1) -> str:
    if months is None:
        return "não se paga"
    if months < 1:
        return "menos de 1 mês"
    return "1 mês" if months == 1 else f"{num(months, digits)} meses"


def table(header: Sequence[str], rows: Iterable[Sequence[str]], align: str = "") -> str:
    """Markdown table; ``align`` has one letter per column (``l`` or ``r``)."""
    marks = ["---:" if a == "r" else "---" for a in (align or "l" * len(header))]
    lines = [f"| {' | '.join(header)} |", f"|{'|'.join(marks)}|"]
    lines += [f"| {' | '.join(r)} |" for r in rows]
    return "\n".join(lines)


def _join(items: Iterable[str]) -> str:
    *head, last = items
    return f"{', '.join(head)} e {last}" if head else last


def _unit(iid: str) -> str:
    return "%" if INDICATORS[iid].unit == "%" else f" {INDICATORS[iid].unit}"


def _ranked(f: Facts) -> list[Problem]:
    return sorted((p for p in f.problems if p.rank), key=lambda p: p.rank or 0)


def _discarded(f: Facts) -> list[Problem]:
    return [p for p in f.problems if not p.rank]


# ---------------------------------------------------------------------------
# Methodology and limitations (also fields of the JSON)
# ---------------------------------------------------------------------------


def methodology(f: Facts) -> str:
    q0, q1 = f.last - 3, f.last - 1
    return "\n".join(
        [
            f"1. **Universo.** Companhias abertas não financeiras com plano de contas comercial, exercício de 12 meses e receita líquida a partir de R$ 4,8 mi, de {f.first} a {f.last}. Usamos a demonstração consolidada quando existe; senão, a individual. São {num(f.companies, 0)} companhias e {num(f.filings, 0)} documentos (DFP e ITR).",
            '2. **Porte.** "Médio" é a faixa de R$ 4,8 mi a R$ 300 mi, o limite do BNDES para média empresa, aplicado à receita líquida nominal. É o recorte mais próximo do cliente típico do Forward.',
            f"3. **Indicadores.** Percentis P25, P50 e P75 por ano, setor e porte, calculados no DuckDB com interpolação linear e publicados só com n ≥ {MIN_N}. As fórmulas citam a conta da CVM.",
            f"4. **Pares.** Cada companhia é comparada com o seu setor e porte no mesmo ano, se houver ao menos {MIN_N}. Faltando pares, vale o setor (dias) ou o porte (G&A) e, por último, o ano inteiro.",
            "5. **Gap.** É a distância até o alvo do cenário: P75 dos pares (conservador), P50 (base) ou P25 (otimista). O indicador é limitado ao P90 dos pares, para que casos extremos não dominem.",
            f"6. **R$.** Dias em excesso × receita ÷ 365 × Selic média de {f.first} a {f.last} ({num(f.selic_pct, 2)}% a.a.); ou pontos percentuais de G&A em excesso × receita. O valor publicado é a **média por companhia aberta de porte médio em {f.last}**, contando as que não têm excesso. A mediana vem ao lado, porque a distribuição é muito concentrada.",
            f"7. **Benefício e ROI.** Benefício = custo × taxa de captura do cenário. Múltiplo = benefício ÷ custo da plataforma no ano 1 (12 mensalidades mais implantação). O payback sem rampa é implantação ÷ benefício mensal líquido, com benefício pleno desde o primeiro mês (é o `paybackMonths` do JSON). O payback com rampa supõe que o benefício cresce em linha reta até o mês {RAMP_MONTHS}. O custo da plataforma entra inteiro em cada problema.",
            "8. **Ranking.** Só entra no top 3 o problema cujo múltiplo no cenário base é ao menos 1. A ordem é a do benefício anual no cenário base.",
            f"9. **Qualidade do reporte.** Reapresentação é documento com versão maior que 1 no índice da CVM. Atraso compara a primeira entrega com o prazo legal (3 meses para a DFP, 45 dias para o ITR), já com o dia útil seguinte e as prorrogações de 2020. O custo usa a média de {q0} a {q1}, porque documentos de {f.last} ainda podem ser reapresentados.",
            f"10. **Textos dos auditores.** Código extrai as seções (ressalva, adversa, abstenção, incerteza de continuidade, ênfase) e o classificador `{f.classifier}` rotula os temas. O classificador só rotula: quem conta é o DuckDB.",
        ]
    )


def limitations(f: Facts) -> list[str]:
    last = f.last
    n_icp = f.series_icp["pmr_dias"][-1]["n"]
    total, found = f.recall
    levels = _ranked(f)[0].facts if _ranked(f) else {}
    n_gap = levels.get("n_icp", n_icp)
    return [
        "Companhias abertas não são empresas médias de capital fechado. Elas têm auditoria, governança e acesso a crédito melhores. Os números servem de referência, não de diagnóstico de um cliente.",
        f"A amostra de porte médio é pequena ({n_icp} companhias em {last}) e inclui holdings, empresas em início de operação e em crise, com G&A alto em relação à receita. Muitos grupos de pares caem para o setor ou o porte inteiro.",
        f"Os custos são muito concentrados. A média por empresa (n = {n_gap}) fica bem acima da mediana, e os múltiplos médios não descrevem a empresa típica.",
        "Não some os benefícios dos três problemas. O G&A já inclui as equipes de cobrança e de tributos, e a conciliação aparece em mais de um agente: parte das horas é a mesma.",
        "As faixas de porte são nominais. Com a inflação, o grupo de porte médio muda de composição ao longo dos anos; por isso a tendência é lida no conjunto das companhias.",
        "O setor é o do cadastro atual da CVM, aplicado a todos os anos.",
        "Saldos são de fim de exercício. Empresas sazonais ou que antecipam recebíveis em dezembro parecem melhores do que são.",
        "G&A segue a classificação de cada empresa na DRE. Quem lança despesas administrativas em outra linha aparece com G&A menor. Parte do G&A alto é escala ou modelo de negócio, não ineficiência.",
        "O plano de contas da CVM é fixo, e muitas companhias deixam linhas zeradas porque lançam o valor em outra. Tratamos tributos a recuperar, fornecedores e G&A zerados como não informados. Com clientes zerados, usamos o total de contas a receber, que pode incluir outros créditos.",
        "Tributos a recuperar incluem antecipações de imposto de renda e créditos que a lei não deixa monetizar logo. Só o ativo circulante entra na conta.",
        "As taxas de captura e o custo da plataforma são premissas do Forward, ainda sem piloto que as comprove. São o que mais move o resultado.",
        "O payback sem rampa supõe benefício pleno desde o primeiro mês e é só um piso. A rampa de adoção também é premissa nossa.",
        f"O custo de capital é a Selic média da série, sem spread. Não medimos a taxa que cada empresa paga; se for maior, o custo financeiro também é. Em {last}, a Selic média foi de {num(f.selic_last_pct, 1)}% a.a.",
        f"Reapresentações recentes ainda vão crescer ({last} está incompleto). Versão maior que 1 não separa correção espontânea de exigência da CVM.",
        f"As seções do parecer são extraídas por expressões regulares. Nos pareceres que a CVM marca como modificados, a extração achou a seção em {num(found, 0)} de {num(total, 0)} casos. Parte das ênfases fica no tema “outros”.",
        f"O custo-hora usa salário de admissão do Novo CAGED (só movimentações declaradas no prazo), menor que o de quem já está empregado. Isso barateia a supervisão humana e favorece um pouco o múltiplo: ela pesa R$ {num(f.platform.oversight_hours_month * f.platform.oversight_hourly_brl, 0)} dos R$ {num(f.platform.monthly, 0)} mensais da plataforma.",
        "A RAIS conta estabelecimentos que declararam, não todos os CNPJs de contabilidade ativos. A base de CNPJ da Receita Federal não respondeu na coleta.",
        "O MTE não publica licença específica para os microdados. A base de uso é o art. 4º do Decreto nº 8.777/2016.",
    ]


# ---------------------------------------------------------------------------
# Sections
# ---------------------------------------------------------------------------


def _executive_summary(f: Facts) -> list[str]:
    top = _ranked(f)
    names = {p.id: p.title[0].lower() + p.title[1:] for p in top}
    others = f", seguido de {_join(names[p.id] for p in top[1:])}" if top[1:] else ""
    pays = _join(pct(p.facts["pays"]["base"]) for p in top)
    medians = _join(mult(p.facts["median_multiple"]["base"]) for p in top)
    means = _join(mult(p.roi["base"]["multiple"]) for p in top)
    rest = _join(mult(p.facts["multiple_without_top5"]["base"]) for p in top)
    by_median = [p.facts["median_multiple"]["base"] for p in top]
    same_order = (
        f" Em {f.last}, a ordem dos problemas é a mesma pela média e pela mediana."
        if by_median == sorted(by_median, reverse=True)
        else ""
    )
    lo, hi = (pick(p.capture["base"] for p in top) for pick in (min, max))
    lines = [
        "## 1. Sumário executivo",
        "",
        f"Nas companhias abertas de porte médio, o problema que mais custa é **{names[top[0].id]}**{others}."
        f" No cenário base, um agente auditor com aprovação humana cobre o custo da plataforma em {pays} das empresas, nessa ordem."
        f" Na empresa mediana, o múltiplo do ano 1 é de {medians}. Na média ele é maior ({means}), porque poucas empresas concentram o custo: sem as cinco maiores, fica em {rest}.{same_order}",
        "",
        f"**São números de modelo, não de piloto.** As taxas de captura ({capture(lo)} a {capture(hi)} do custo, conforme o problema) e o custo da plataforma são premissas nossas. No custo administrativo, o benefício são horas liberadas: só vira caixa se a empresa realocar ou reduzir essa capacidade.",
        "",
        table(
            [
                "#",
                "Problema",
                "Empresas em que se paga (base)",
                "Múltiplo da empresa mediana (base)",
                "Múltiplo médio (conservador – base – otimista)",
                "Custo médio/ano (conservador – base – otimista)",
            ],
            [
                [
                    str(p.rank),
                    p.title,
                    f"{pct(p.facts['pays']['base'])} de {p.facts['n_icp']}",
                    mult(p.facts["median_multiple"]["base"]),
                    " – ".join(mult(p.roi[s]["multiple"]) for s in SCENARIOS),
                    " – ".join(brl(p.cost[s]) for s in SCENARIOS),
                ]
                for p in top
            ],
            "llrrrr",
        ),
        "",
        f"Valores por companhia aberta de porte médio (receita de R$ 4,8 mi a R$ 300 mi; média de {brl(top[0].facts['mean_revenue_icp'])}) em {f.last}. Para empresas menores, veja a tabela por faixa de receita na seção 6.",
        "",
    ]
    weak = top[-1]
    if is_indication(weak):
        lines += [
            f"**O {len(top)}º lugar é um indício, não uma conclusão.** Em {names[weak.id]}, a média só passa do custo da plataforma ({mult(weak.roi['base']['multiple'])}) por causa das cinco maiores empresas. Sem elas, o múltiplo é de {mult(weak.facts['multiple_without_top5']['base'])}.",
            "",
        ]
    for p in _discarded(f):
        if p.hypothesis:
            lines += [
                f'**Uma hipótese caiu.** "{p.title}" estava entre as três iniciais, mas o retrabalho que os dados permitem medir custa {brl(p.cost["base"])} por empresa por ano. O lugar dela ficou com {names[top[-1].id]} (seção 5).',
                "",
            ]
    lines += [
        "**E daí?** A auditoria vem antes da automação. Um dono ou CFO deve medir três números antes de contratar: G&A sobre a receita, prazo médio de recebimento e tributos a recuperar em dias de receita. Esta conta só gera benefício para quem está pior que os pares. Quem está melhor nos três deve procurar outro problema.",
        "",
    ]
    return lines


def _why_now(f: Facts) -> list[str]:
    w = f.wages
    m = f.market
    o = f.office_wage
    office = (
        f" Dentro de escritórios de contabilidade, a mediana do contador foi de R$ {num(o.p50, 0)} ({num(o.n, 0)} admissões)."
        if o and o.n >= MIN_N
        else ""
    )
    return [
        "## 2. Por que agora",
        "",
        "- **Dois sistemas de tributos ao mesmo tempo.** A CBS e o IBS começaram em 2026 com alíquotas de teste (0,9% e 0,1%). Em 2027 a CBS passa a valer e PIS e Cofins acabam. De 2029 a 2032, ICMS e ISS caem aos poucos, até a extinção em 2033 (EC nº 132/2023, ADCT, arts. 125 a 129). Até lá, a contabilidade apura e concilia créditos nos dois regimes.",
        f"- **Dinheiro parado está caro.** A Selic média foi de {num(f.selic_last_pct, 1)}% a.a. em {f.last}, contra {num(f.selic_pct, 1)}% na média de {f.first} a {f.last}. Financiar um dia a mais de prazo custou {pct(f.selic_last_pct / f.selic_pct - 1)} mais do que na média da série.",
        f"- **O trabalho contábil é feito por muitos escritórios pequenos.** Em 2025, {num(m.with_employees, 0)} estabelecimentos de contabilidade tinham empregados, com {num(m.employees, 0)} vínculos ativos. Só {num(m.with_10_plus, 0)} tinham 10 ou mais ({pct(m.with_10_plus / m.with_employees)}), e eles concentravam {pct(m.employees_10_plus / m.employees)} dos vínculos (RAIS 2025).",
        f"- **Referência de custo-hora.** O salário mediano de admissão em 2025 foi de R$ {num(w['252210'].p50, 0)} para contador ({num(w['252210'].n, 0)} admissões) e R$ {num(w['413110'].p50, 0)} para auxiliar de contabilidade ({num(w['413110'].n, 0)} admissões), segundo o Novo CAGED.{office} Com encargos de 80% e 160 horas por mês, a hora do contador sai por R$ {num(f.hourly, 2)}.",
        "",
    ]


def _scope(f: Facts) -> list[str]:
    icp = {p["year"]: p["n"] for p in f.series_icp["pmr_dias"]}
    years = [y for y in (2010, 2015, 2020, f.last - 1, f.last) if y in icp]
    n_all = {p["year"]: p["n"] for p in f.series["pmr_dias"]}
    return [
        "## 3. O que foi medido",
        "",
        f"{num(f.companies, 0)} companhias abertas não financeiras, {num(f.filings, 0)} documentos entregues à CVM, exercícios de {f.first} a {f.last}. O recorte de porte médio é a referência mais próxima de uma empresa média; ele **não** é uma amostra de empresas de capital fechado.",
        "",
        table(
            ["Companhias por ano", *(str(y) for y in years)],
            [
                ["Todas", *(num(n_all[y], 0) for y in years)],
                ["Porte médio", *(num(icp[y], 0) for y in years)],
            ],
            "l" + "r" * len(years),
        ),
        "",
        "As fontes, com licença e data de coleta, estão no apêndice C.",
        "",
    ]


def _trend_sentence(iid: str, f: Facts) -> str:
    a, b = f.series[iid][0], f.series[iid][-1]
    verb = "subiu" if b["p50"] > a["p50"] else "caiu"
    u = _unit(iid)
    return (
        f"No conjunto das companhias, a mediana {verb} de {num(a['p50'])}{u} em {a['year']}"
        f" para {num(b['p50'])}{u} em {b['year']}."
    )


def _evidence(p: Problem, f: Facts) -> list[str]:
    main = p.indicators[0]
    last = f.series_icp[main][-1]
    u = _unit(main)
    total, within = p.facts["spread"]
    icp = (
        f"Em {last['year']}, a mediana das companhias de porte médio foi de"
        f" **{num(last['p50'])}{u}** (P25 {num(last['p25'])}, P75 {num(last['p75'])},"
        f" n = {last['n']})."
    )
    extra = {
        "capital_de_giro": (
            f"Dentro de um mesmo setor, a distância entre P25 e P75 é de {num(within, 0)} dias, em média; no conjunto, é de {num(total, 0)}."
            + (
                " O setor explica pouco dessa diferença. O resto pode ser gestão, tipo de cliente ou poder de negociação."
                if within >= 0.75 * total
                else " Boa parte da diferença vem do setor."
            )
        ),
        "custo_administrativo": (
            "Empresas menores carregam mais estrutura por real de receita, e a diferença entre quartis é grande. Parte disso é escala, que nenhum agente resolve."
        ),
        "creditos_tributarios": (
            f"O pior quartil também piorou: o P75 foi de {num(f.series[main][0]['p75'])} para {num(f.series[main][-1]['p75'])} dias. O dado é o saldo no fim do ano, não a idade do crédito: saldo alto é um sinal a investigar, não prova de crédito esquecido."
        ),
    }[p.id]
    return [f"{icp} {_trend_sentence(main, f)} {extra}", ""]


def _indicator_table(p: Problem, f: Facts) -> list[str]:
    rows = []
    for iid in p.indicators:
        for label, data in (("Porte médio", f.series_icp), ("Todas", f.series)):
            r = data[iid][-1]
            rows.append(
                [
                    INDICATORS[iid].name,
                    label,
                    num(r["p25"]),
                    num(r["p50"]),
                    num(r["p75"]),
                    num(r["n"], 0),
                ]
            )
    return [
        table([f"Indicador ({f.last})", "Recorte", "P25", "P50", "P75", "n"], rows, "llrrrr"),
        "",
    ]


def _sector_table(p: Problem, f: Facts) -> list[str]:
    main = p.indicators[0]
    rows = [
        b
        for b in f.bench
        if b["indicatorId"] == main
        and b["year"] == f.last
        and b["sector"] != ALL
        and b["sizeBand"] == ALL
        and b["n"] >= 15
    ]
    if not rows:
        return []
    rows.sort(key=lambda b: -b["p50"])
    picked = rows if len(rows) <= 8 else rows[:4] + rows[-4:]
    title = f"**Por setor em {f.last}** (todas as companhias, setores com n ≥ 15"
    title += "; os quatro maiores e os quatro menores):" if len(rows) > 8 else "):"
    return [
        title,
        "",
        table(
            ["Setor", "P25", "P50", "P75", "n"],
            [
                [
                    str(b["sector"]),
                    num(b["p25"]),
                    num(b["p50"]),
                    num(b["p75"]),
                    num(b["n"], 0),
                ]
                for b in picked
            ],
            "lrrrr",
        ),
        "",
    ]


def is_indication(p: Problem) -> bool:
    """The mean only covers the platform because of the five largest companies."""
    return bool(p.facts["multiple_without_top5"]["base"] < 1 <= p.roi["base"]["multiple"])


PEER_LABEL = {
    "setor_porte": "com o próprio setor e porte",
    "sector": "com o setor inteiro, de qualquer porte",
    "size_band": "com todas as de porte médio, de qualquer setor",
    "ano": "com todas as companhias do ano",
}


def _peers_sentence(p: Problem) -> str:
    levels = p.facts["peer_levels"]
    n = sum(levels.values())
    (n0, l0), *more = [(levels[k], v) for k, v in PEER_LABEL.items() if k in levels]
    parts = [f"{n0} foram comparadas {l0}", *(f"{n_}, {label}" for n_, label in more)]
    cross = (levels.get("size_band", 0) + levels.get("ano", 0)) / n
    note = " Nessas últimas, parte do excesso é diferença entre setores." if cross > 0.5 else ""
    return f"Das {n} empresas, {'; '.join(parts)}.{note}"


def _cost_block(p: Problem) -> list[str]:
    x = p.facts
    return [
        "#### Quanto custa",
        "",
        table(
            [
                "Por companhia aberta de porte médio, por ano",
                *(SCENARIO_LABEL[s] for s in SCENARIOS),
            ],
            [
                ["Alvo", "P75 dos pares", "P50 dos pares", "P25 dos pares"],
                ["**Custo médio**", *(f"**{brl(p.cost[s])}**" for s in SCENARIOS)],
                ["Custo mediano", *(brl(x["cost_median"][s]) for s in SCENARIOS)],
                ["Empresas com excesso", *(pct(x["share_with_gap"][s]) for s in SCENARIOS)],
            ],
            "lrrr",
        ),
        "",
        f"A média é puxada por poucas empresas: as cinco maiores respondem por {pct(x['top5'])} do custo base. Entre as {x['n_with_gap']} empresas acima da mediana dos pares, o custo mediano é de {brl(x['median_with_gap'])}. Sem as cinco maiores, o custo médio base cai para {brl(x['cost_without_top5']['base'])}.",
        "",
        _peers_sentence(p),
        "",
        f"*Método:* {p.cost_method}",
        "",
    ]


def _solution_block(p: Problem) -> list[str]:
    return [
        "#### O que o agente faz",
        "",
        f"{p.solution} Bucket principal: **{BUCKET_LABEL[p.bucket]}**.",
        "",
        table(["Etapa", "Bucket"], [[s, BUCKET_LABEL[b]] for s, b in p.steps]),
        "",
        "Skills do plugin: " + ", ".join(f"`{s}`" for s in p.skills) + ".",
        "",
    ]


def _roi_block(p: Problem) -> list[str]:
    pays = p.facts["pays"]
    lines = [
        "#### Multiplicador",
        "",
        table(
            ["Ano 1", *(SCENARIO_LABEL[s] for s in SCENARIOS)],
            [
                ["Taxa de captura", *(capture(p.capture[s]) for s in SCENARIOS)],
                [
                    "Benefício médio (horas liberadas, em R$)"
                    if p.id == "custo_administrativo"
                    else "Benefício médio",
                    *(brl(p.benefit[s]) for s in SCENARIOS),
                ],
                [
                    "**Múltiplo médio**",
                    *(f"**{mult(p.roi[s]['multiple'])}**" for s in SCENARIOS),
                ],
                [
                    "Múltiplo da empresa mediana",
                    *(mult(p.facts["median_multiple"][s]) for s in SCENARIOS),
                ],
                [
                    "Múltiplo médio sem as cinco maiores",
                    *(mult(p.facts["multiple_without_top5"][s]) for s in SCENARIOS),
                ],
                [
                    f"Payback com rampa de {RAMP_MONTHS} meses",
                    *(payback(p.facts["payback_ramp"][s], digits=0) for s in SCENARIOS),
                ],
                [
                    "Payback sem rampa (piso teórico)",
                    *(payback(p.roi[s]["paybackMonths"]) for s in SCENARIOS),
                ],
                [
                    f"Empresas em que se paga (n = {p.facts['n_icp']})",
                    *(pct(pays[s]) for s in SCENARIOS),
                ],
            ],
            "lrrr",
        ),
        "",
    ]
    if p.roi["conservative"]["multiple"] < 1:
        lines += [
            f"**No cenário conservador, o agente não se paga** ({mult(p.roi['conservative']['multiple'])}). Sozinho, este problema não justifica a contratação.",
            "",
        ]
    return lines


SO_WHAT = {
    "custo_administrativo": "comece pelo G&A, mas não prometa cortar G&A. O agente mexe só no back-office financeiro e contábil. A conversa certa é sobre horas gastas com digitação, conciliação e fechamento.",
    "capital_de_giro": "peça o relatório de contas a receber por idade antes da proposta. Se o prazo já está abaixo da mediana do setor, este problema dificilmente paga o serviço.",
    "creditos_tributarios": "venda como complemento, não como porta de entrada. Vale procurar as empresas com saldo alto, medir a idade dos créditos e revisar os créditos de PIS e Cofins na virada para a CBS.",
}


def _assumption_value(a: Assumption) -> str:
    if a.id == "alvo_benchmark":
        return f"P{num(a.value * 100, 0)}"
    if a.id.startswith(("captura_", "ga_parcela_")):
        return capture(a.value)
    return num(a.value, 4).rstrip("0").rstrip(",") if a.value % 1 else num(a.value, 0)


def _assumptions_table(p: Problem) -> list[str]:
    rows = [
        [
            a.text,
            _assumption_value(a),
            a.source,
        ]
        for a in p.assumptions
        if not a.id.startswith("plataforma_")
    ]
    return [
        "<details><summary>Premissas deste problema</summary>",
        "",
        table(["Premissa", "Valor", "Fonte"], rows, "lrl"),
        "",
        "As premissas de custo da plataforma estão na seção 7.",
        "",
        "</details>",
        "",
    ]


def _problem(p: Problem, f: Facts) -> list[str]:
    main = p.indicators[0]
    tag = "" if p.hypothesis else " (entrou no lugar de uma hipótese inicial)"
    return [
        f"### 4.{p.rank} {p.title}{tag}",
        "",
        *_evidence(p, f),
        f"![{INDICATORS[main].name}, {f.first} a {f.last}]({f.charts[main]})",
        "",
        *_indicator_table(p, f),
        *_sector_table(p, f),
        *_cost_block(p),
        *_solution_block(p),
        *_roi_block(p),
        f"**E daí?** Para quem vende ou contrata o serviço: {SO_WHAT[p.id]}",
        "",
        *_assumptions_table(p),
    ]


def _quality(f: Facts) -> list[str]:
    p = next(x for x in f.problems if x.id == QUALITY_ID)
    years = {2010, 2015, 2020, f.last - 3, f.last - 2, f.last - 1, f.last}
    going_concern_from = min(
        (q["year"] for q in f.quality if q["incerteza_continuidade"] > 0), default=f.first
    )
    rows = [q for q in f.quality if q["year"] in years]
    y0, y1 = f.themes_years
    ifrs = [(y, s) for y, s, _ in f.ifrs_share if y <= 2013]
    dfp_pct, dfp_n = f.restated_all["DFP"]
    itr_pct, itr_n = f.restated_all["ITR"]
    title = (
        "## 5. A hipótese que caiu: qualidade do reporte"
        if not p.rank
        else "## 5. Qualidade do reporte em detalhe"
    )
    out = [
        title,
        "",
        f"O problema existe: {num(dfp_pct)}% das {num(dfp_n, 0)} DFPs e {num(itr_pct)}% dos {num(itr_n, 0)} ITRs de {f.last - 1} foram reapresentados, contando todas as companhias. O que não aparece é o custo. Uma companhia de porte médio reapresenta {num(p.facts['restated_docs_per_year'], 2)} documento por ano (média de {f.last - 3} a {f.last - 1}, {num(p.facts['n'], 0)} observações). A 40 horas por documento, isso dá {brl(p.cost['base'])} por ano (faixa de {brl(p.cost['conservative'])} a {brl(p.cost['optimistic'])}), e o múltiplo no cenário base é de {num(p.roi['base']['multiple'], 2)}×.",
        "",
        "A conta cobre só horas de retrabalho. Multa, perda de confiança e crédito mais caro ficam de fora, porque os dados abertos não os medem. Para um escritório que fecha dezenas de empresas, o resultado pode ser outro.",
        "",
        table(
            [
                "Ano",
                "n",
                "Opinião modificada",
                "Incerteza de continuidade",
                "Com ênfase",
                "DFP reapresentada",
                "DFP em atraso",
                "ITR em atraso",
            ],
            [
                [
                    str(q["year"]),
                    num(q["n"], 0),
                    pct(q["opiniao_modificada"], 1),
                    "—" if q["year"] < going_concern_from else pct(q["incerteza_continuidade"], 1),
                    pct(q["enfase"], 1),
                    pct(q["dfp_reapresentada"], 1),
                    pct(q["dfp_atrasada"], 1),
                    "—" if q["itr_atrasada"] is None else pct(q["itr_atrasada"], 1),
                ]
                for q in rows
            ],
            "r" * 8,
        ),
        "",
        f"Percentual das companhias da amostra; para o ITR, percentual dos documentos. A seção separada de incerteza de continuidade só aparece nos pareceres a partir de {going_concern_from}; antes, o tema vinha como ênfase. As reapresentações de {f.last} ainda vão crescer.",
        "",
        f"![Dias até a entrega da DFP]({f.charts['prazo_dfp_dias']})",
        "",
        f"**Do que os auditores falam** ({y0} a {y1}; cada companhia conta uma vez por ano e por tema):",
        "",
        table(
            ["Tema", "Opinião modificada", "Incerteza de continuidade", "Ênfase", "Total"],
            [
                [
                    THEMES[str(t["theme"])],
                    num(t["modificada"], 0),
                    num(t["incerteza"], 0),
                    num(t["enfase"], 0),
                    num(t["total"], 0),
                ]
                for t in f.themes[:8]
            ],
            "lrrrr",
        ),
        "",
        "Uma companhia pode citar vários temas no mesmo ano, então as linhas não somam.",
        "",
    ]
    if ifrs:
        lo, hi = min(s for _, s in ifrs), max(s for _, s in ifrs)
        out += [
            f"**Cuidado com a série.** De {ifrs[0][0]} a {ifrs[-1][0]}, entre {pct(lo)} e {pct(hi)} das ênfases tratavam da diferença entre a prática brasileira e o IFRS nas demonstrações individuais. Era um texto padrão da época, não um problema das empresas. A queda nas ênfases depois disso não mede melhora de qualidade.",
            "",
        ]
    return out


SENSITIVITY_LABEL = {
    "base": "**Cenário base**",
    "alvo": "Alvo: P75 / P25 dos pares, em vez de P50",
    "captura": "Taxa de captura: conservadora / otimista",
    "parcela_backoffice": "— só a parcela do excesso que é back-office (10% / 20%, em vez de 15%)",
    "parcela_automatizavel": "— só a parcela que o agente elimina (25% / 50%, em vez de 35%)",
    "plataforma": "Custo da plataforma no ano 1 (implantação e mensalidades): dobro / metade",
    "selic": "Custo de capital: Selic média do último ano, não da série",
    "pares": "Pares, quando falta setor × porte: setor inteiro no lugar de porte, ou o contrário",
    "sem_corte": "Sem limitar o indicador ao P90 dos pares",
    "sem_top5": "Sem as cinco empresas de maior custo",
}


def _sensitivity(f: Facts) -> list[str]:
    top = _ranked(f)
    values = {
        p.id: p.sensitivity | {"sem_top5": (p.facts["multiple_without_top5"]["base"],)} for p in top
    }
    rows = [
        [label, *(" / ".join(mult(v) for v in values[p.id].get(key, ())) or "—" for p in top)]
        for key, label in SENSITIVITY_LABEL.items()
    ]
    breaks = [p.title for p in top if min(min(v) for v in values[p.id].values()) < 1]
    fragile = (
        f" Em {_join(b[0].lower() + b[1:] for b in breaks)}, pelo menos uma dessas mudanças leva o múltiplo médio abaixo de 1."
        if breaks
        else " Nenhuma dessas mudanças, sozinha, leva um múltiplo médio abaixo de 1."
    )
    return [
        "## 6. As premissas que mais mexem no resultado",
        "",
        "Múltiplo médio do ano 1 quando uma premissa muda e as outras ficam no cenário base:",
        "",
        table(["Mudança", *(p.title for p in top)], rows, "l" + "r" * len(top)),
        "",
        f"Captura e custo da plataforma são estimativas nossas e são os primeiros números a medir no piloto. O resto vem dos dados.{fragile}",
        "",
        *_by_revenue(f),
        *_stability(f),
    ]


def _by_revenue(f: Facts) -> list[str]:
    """The platform costs the same for everyone; the gap cost grows with revenue."""
    top = _ranked(f)
    slices = [p.facts["by_revenue"] for p in top]
    rows = []
    for i, ref in enumerate(slices[0]):
        low = "R$ 4,8 mi" if ref["low"] == 0 else brl(ref["low"])
        cells = [
            f"{mult(s[i]['multiple'])} / {pct(s[i]['pays'])} / {s[i]['n']}"
            if s[i]["n"] >= MIN_N
            else f"n < {MIN_N}"
            for s in slices
        ]
        rows.append([f"{low} a {brl(ref['high'])}".replace(",0 mi", " mi"), *cells])
    scale = ""
    for p in top:
        small = p.facts["by_revenue"][0]
        if p.id == "custo_administrativo" and small["pays"] > p.facts["pays"]["base"]:
            scale = f" No custo administrativo, os {pct(small['pays'])} dessa linha enganam: empresa pequena tem mais G&A por real de receita, e aqui ela é comparada com empresas de até R$ 300 mi. Parte desse excesso é escala, que o agente não resolve."
    return [
        "**E numa empresa menor?** A plataforma custa o mesmo para todas, mas o custo do problema cresce com a receita. No cenário base, por faixa de receita (múltiplo médio / empresas em que se paga / n):",
        "",
        table(["Receita anual", *(p.title for p in top)], rows, "l" + "r" * len(top)),
        "",
        f"Para um cliente que fatura menos de {brl(slices[0][0]['high']).replace(',0 mi', ' mi')}, use a primeira linha, não a média geral.{scale}",
        "",
    ]


def _stability(f: Facts) -> list[str]:
    """Same method and premises applied to each of the last years."""
    top = _ranked(f)
    invested = f.platform.first_year
    by_year = {p.id: {r["year"]: r for r in p.facts["by_year"]} for p in top}
    years = sorted(by_year[top[0].id])

    def multiple(p: Problem, year: int, key: str = "mean") -> float:
        return by_year[p.id][year][key] * p.capture["base"] / invested

    rows = [
        [
            str(y),
            *(
                f"{brl(by_year[p.id][y]['mean'])} / {brl(by_year[p.id][y]['median'])} / {mult(multiple(p, y))}"
                for p in top
            ),
        ]
        for y in years
    ]
    always = all(multiple(a, y) >= multiple(b, y) for y in years for a, b in pairwise(top))
    notes = [
        "Pela média, a ordem dos problemas é a mesma em todos esses anos."
        if always
        else "Pela média, a ordem dos problemas muda em alguns desses anos."
    ]
    jumps = []
    for p in top:
        values = [multiple(p, y) for y in years]
        if min(values) < 1.5:
            notes.append(
                f"{p.title} fica no limite: o múltiplo médio vai de {mult(min(values))} a {mult(max(values))}."
            )
        medians = [by_year[p.id][y]["median"] for y in years]
        if medians[-1] > 2 * max(medians[:-1], default=medians[-1]):
            jumps.append(
                f"{p.title[0].lower() + p.title[1:]} (no máximo {brl(max(medians[:-1]))} até {years[-2]}, {brl(medians[-1])} em {years[-1]})"
            )
    if jumps:
        notes.append(
            f"O custo da empresa mediana saltou em {_join(jumps)}. O salto coincide com uma amostra menor, então não conte com esse valor para uma empresa típica."
            if by_year[top[0].id][years[-1]]["n"] < by_year[top[0].id][years[-2]]["n"]
            else f"O custo da empresa mediana saltou em {_join(jumps)}."
        )
    return [
        f"**E nos outros anos?** A mesma conta, com as mesmas premissas, de {years[0]} a {years[-1]} (custo médio / custo mediano / múltiplo médio, cenário base):",
        "",
        table(["Ano", *(p.title for p in top)], rows, "r" * (1 + len(top))),
        "",
        " ".join(notes),
        "",
    ]


def _platform(f: Facts) -> list[str]:
    pl = f.platform
    rows = [[a.text, num(a.value, 2 if a.value % 1 else 0), a.source] for a in pl.assumptions()]
    rows.append(
        [
            "Rampa linear até o benefício pleno, usada só no payback com rampa, meses",
            str(RAMP_MONTHS),
            FORWARD,
        ]
    )
    even = [
        [
            p.title,
            brl(p.benefit["base"]),
            f"{brl((p.benefit['base'] - pl.one_time_brl) / 12)}/mês",
        ]
        for p in _ranked(f)
    ]
    return [
        "## 7. Quanto custa a plataforma",
        "",
        f"Premissa usada em todos os múltiplos: R$ {num(pl.monthly, 0)} por mês, mais {brl(pl.one_time_brl)} de implantação. No ano 1, {brl(pl.first_year)}. Não é tabela de preços. Não inclui as horas da equipe do cliente com integração, limpeza de dados e testes; na proposta, some esse custo.",
        "",
        table(["Item", "Valor", "Fonte"], rows, "lrl"),
        "",
        "Custo mensal máximo para o benefício médio do cenário base ainda pagar o ano 1:",
        "",
        table(["Problema", "Benefício base", "Teto de custo recorrente"], even, "lrr"),
        "",
    ]


def _appendix(f: Facts) -> list[str]:
    icp_rows = [
        [
            ind.name,
            ind.unit,
            *(num(f.series_icp[i][-1][k]) for k in ("p25", "p50", "p75")),
            num(f.series_icp[i][-1]["n"], 0),
        ]
        for i, ind in INDICATORS.items()
    ]
    total, found = f.recall
    return [
        "## Apêndice A. Conferência",
        "",
        "Três números do relatório recalculados direto dos arquivos brutos da CVM. O recálculo usa só a biblioteca padrão do Python, sem DuckDB nem os arquivos tratados. Ele confirma a leitura e a aritmética; as regras do método (que conta usar, que empresa entra) são as mesmas da seção 8.",
        "",
        table(
            ["Número", "Arquivo bruto", "Recalculado", "No relatório", "Confere"],
            [
                [
                    c.label,
                    f"`{c.source}`",
                    num(c.recomputed, 4),
                    num(c.pipeline, 4),
                    "sim" if c.ok else "**não**",
                ]
                for c in f.checks
            ],
            "llrrl",
        )
        if f.checks
        else "A conferência não foi executada nesta geração.",
        "",
        "O build falha se algum deles divergir.",
        "",
        f"## Apêndice B. Benchmarks de porte médio, {f.last}",
        "",
        f"{size_band_label(ICP_BAND)}. O JSON traz {num(len(f.bench), 0)} linhas, por indicador, setor, porte e ano, todas com n ≥ {MIN_N}.",
        "",
        table(["Indicador", "Unidade", "P25", "P50", "P75", "n"], icp_rows, "llrrrr"),
        "",
        "## Apêndice C. Fontes e reprodução",
        "",
        table(
            ["Fonte", "Cobertura", "Licença", "Coleta"],
            [
                [f"[{s['name']}]({s['url']})", s["coverage"], s["license"], s["retrievedAt"][:10]]
                for s in f.sources.values()
            ],
        ),
        "",
        "Para refazer o relatório: `make research` na raiz do repositório.",
        "",
        f"- Os hashes SHA-256 de cada arquivo baixado estão em [`{f.checksums_file}`]({f.checksums_file}).",
        f"- Classificador de temas usado: `{f.classifier}`. A extração achou a seção esperada em {num(found, 0)} dos {num(total, 0)} pareceres que a CVM marca como modificados.",
        f"- Gerado em {f.generated_at}.",
        "",
    ]


def render(f: Facts) -> str:
    out: list[str] = [
        f"# State of Work: Contabilidade & BPO {f.last + 1}",
        "",
        f"> Forward Research · dados públicos de {f.first} a {f.last} · gerado em {f.generated_at[:10]}",
        "> Este relatório usa dados de companhias abertas. Não é recomendação de investimento nem diagnóstico de uma empresa específica.",
        "",
        *_executive_summary(f),
        *_why_now(f),
        *_scope(f),
        "## 4. Os três problemas",
        "",
    ]
    for p in _ranked(f):
        out += _problem(p, f)
    out += _quality(f)
    out += _sensitivity(f)
    out += _platform(f)
    out += ["## 8. Metodologia", "", methodology(f), "", "## 9. Limitações", ""]
    out += [f"{i}. {text}" for i, text in enumerate(limitations(f), start=1)]
    out += ["", *_appendix(f)]
    return "\n".join(out).rstrip() + "\n"
