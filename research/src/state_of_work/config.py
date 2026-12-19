"""Paths and fixed parameters of the State of Work engine."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

RESEARCH_DIR = Path(__file__).resolve().parents[2]

FIRST_YEAR = 2010
LAST_YEAR = 2025


@dataclass(frozen=True)
class Paths:
    root: Path = RESEARCH_DIR
    data: Path = field(default_factory=lambda: RESEARCH_DIR / "data")
    out: Path = field(default_factory=lambda: RESEARCH_DIR / "out")

    @property
    def raw(self) -> Path:
        return self.data / "raw"

    @property
    def staging(self) -> Path:
        return self.data / "staging"

    @property
    def scratch(self) -> Path:
        """Fresh directories for 7z extraction live here; they are deleted after use."""
        return self.data / "extract"

    @property
    def manifest(self) -> Path:
        return self.raw / "manifest.json"

    @property
    def sources_yaml(self) -> Path:
        return self.root / "sources.yaml"

    @property
    def charts(self) -> Path:
        return self.out / "charts"

    @classmethod
    def at(cls, root: Path) -> Paths:
        """Paths rooted somewhere else (tests use a tmp dir)."""
        return cls(root=root, data=root / "data", out=root / "out")
