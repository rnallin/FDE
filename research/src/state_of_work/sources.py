"""Registry of public sources (``research/sources.yaml``)."""

from __future__ import annotations

from pathlib import Path

import yaml
from pydantic import BaseModel, ConfigDict


class Source(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    name: str
    url: str
    license: str
    coverage: str
    periodicity: str
    retrievedAt: str
    notes: str = ""


def load_sources(path: Path) -> dict[str, Source]:
    doc = yaml.safe_load(path.read_text(encoding="utf-8"))
    sources = [Source.model_validate(item) for item in doc["sources"]]
    ids = [s.id for s in sources]
    if len(ids) != len(set(ids)):
        raise ValueError("duplicate source id in sources.yaml")
    for s in sources:
        if not s.license.strip():
            raise ValueError(f"source {s.id} has no license")
    return {s.id: s for s in sources}
