"""The JSON contract of a State of Work report (feeds /research and the ``benchmarks`` table).

Field names follow the contract exactly (camelCase). ``extra='forbid'`` keeps
unknown fields out. ``paybackMonths`` is ``null`` when the scenario never pays
back (net annual benefit ≤ 0).
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from state_of_work.analysis.costing import Unit

Bucket = Literal["delete", "plain_code", "agent", "human"]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Coverage(_Strict):
    from_: int = Field(alias="from")
    to: int
    companies: int
    filings: int

    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class SourceRef(_Strict):
    id: str
    name: str
    url: str
    license: str
    coverage: str
    retrievedAt: str


class Point(_Strict):
    year: int
    p25: float
    p50: float
    p75: float
    n: int


class IndicatorOut(_Strict):
    id: str
    name: str
    unit: str
    formula: str
    series: list[Point]


class Range(_Strict):
    conservative: float
    base: float
    optimistic: float

    @model_validator(mode="after")
    def _ordered(self) -> Range:
        if not self.conservative <= self.base <= self.optimistic:
            raise ValueError("expected conservative ≤ base ≤ optimistic")
        return self


class AssumptionOut(_Strict):
    id: str
    text: str
    value: float
    #: "fração" is a share from 0 to 1: shown as a percentage
    unit: Unit
    source: str


class AgentSolution(_Strict):
    bucket: Bucket
    description: str
    skills: list[str]


class RoiPoint(_Strict):
    multiple: float
    #: theoretical floor: full benefit from the first month
    paybackMonths: float | None
    #: with the adoption ramp of the report
    paybackRampMonths: float | None


class Roi(_Strict):
    conservative: RoiPoint
    base: RoiPoint
    optimistic: RoiPoint


class ShareRange(Range):
    """Fractions of companies, from 0 to 1."""

    @model_validator(mode="after")
    def _fractions(self) -> ShareRange:
        if self.conservative < 0 or self.optimistic > 1:
            raise ValueError("shares must be between 0 and 1")
        return self


class TypicalCompany(_Strict):
    """The median company, next to the means in ``costBrl`` and ``roi`` (skewed by a few)."""

    costBrl: Range
    multiple: Range
    payingShare: ShareRange
    n: int = Field(gt=0)


class PeerGroups(_Strict):
    """How many companies were compared with each kind of peer group."""

    sectorAndSize: int = Field(ge=0)
    sector: int = Field(ge=0)
    size: int = Field(ge=0)
    year: int = Field(ge=0)


class Concentration(_Strict):
    """How much of the result depends on the five companies with the largest gaps."""

    top5CostShare: float = Field(ge=0, le=1)
    multipleWithoutTop5: Range


class ProblemOut(_Strict):
    rank: int
    id: str
    title: str
    summary: str
    indicators: list[IndicatorOut]
    costBrl: Range
    costMethod: str
    assumptions: list[AssumptionOut]
    agentSolution: AgentSolution
    roi: Roi
    typicalCompany: TypicalCompany
    peerGroups: PeerGroups
    concentration: Concentration
    #: "indication": without the five largest companies the agent does not pay for itself
    evidence: Literal["supported", "indication"]


class Benchmark(_Strict):
    indicatorId: str
    sector: str
    sizeBand: str
    year: int
    p25: float
    p50: float
    p75: float
    n: int


class MarketSizing(_Strict):
    description: str
    value: float
    unit: str
    source: str


class Report(_Strict):
    id: str
    title: str
    vertical: str
    generatedAt: str
    coverage: Coverage
    sources: list[SourceRef]
    problems: list[ProblemOut]
    benchmarks: list[Benchmark]
    marketSizing: MarketSizing
    methodology: str
    limitations: list[str]

    @model_validator(mode="after")
    def _ranks(self) -> Report:
        ranks = [p.rank for p in self.problems]
        if ranks != list(range(1, len(ranks) + 1)):
            raise ValueError(f"problem ranks must be 1..n in order, got {ranks}")
        source_ids = {s.id for s in self.sources}
        for p in self.problems:
            for a in p.assumptions:
                cited = {x.strip().split(" ")[0] for x in a.source.split(";")}
                known = cited & source_ids
                if not known and not a.source.startswith("premissa"):
                    raise ValueError(f"assumption {a.id} cites no known source: {a.source}")
        return self
