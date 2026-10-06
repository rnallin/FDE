#!/usr/bin/env python3
"""Extract Mermaid diagrams from markdown and render them to SVG and PNG.

Requires npx and a working Chrome/Chromium for mermaid-cli.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIR = PROJECT_ROOT / "assets" / "diagrams"
EXCLUDE_DIRS = {".git", ".venv", "node_modules", ".wrangler", "__pycache__"}

MERMAID_RE = re.compile(r"```mermaid\s*\n(.*?)\n```", re.DOTALL)


def find_mermaid_blocks() -> list[dict[str, str]]:
    blocks = []
    for path in PROJECT_ROOT.rglob("*.md"):
        if any(part in EXCLUDE_DIRS for part in path.parts):
            continue
        text = path.read_text(encoding="utf-8")
        for idx, match in enumerate(MERMAID_RE.finditer(text), start=1):
            block = match.group(1).strip()
            if not block:
                continue
            rel = path.relative_to(PROJECT_ROOT).with_suffix("")
            slug = rel.as_posix().replace("/", "_").replace(" ", "_")
            blocks.append(
                {
                    "name": f"{slug}_{idx:02d}",
                    "code": block,
                    "source": str(path.relative_to(PROJECT_ROOT)),
                }
            )
    return blocks


def write_mmd_files(blocks: list[dict[str, str]]) -> list[Path]:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    written = []
    for block in blocks:
        mmd_path = OUTPUT_DIR / f"{block['name']}.mmd"
        mmd_path.write_text(block["code"], encoding="utf-8")
        written.append(mmd_path)
    return written


def render(mmd_path: Path) -> bool:
    for ext in ("svg", "png"):
        out_path = mmd_path.with_suffix(f".{ext}")
        cmd = [
            "npx",
            "-y",
            "@mermaid-js/mermaid-cli",
            "-i",
            str(mmd_path),
            "-o",
            str(out_path),
        ]
        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            print(f"Failed to render {mmd_path} -> {out_path}", file=sys.stderr)
            print(result.stdout)
            print(result.stderr)
            return False
    return True


def main() -> int:
    blocks = find_mermaid_blocks()
    if not blocks:
        print("No Mermaid blocks found.")
        return 0

    print(f"Found {len(blocks)} Mermaid block(s):")
    for block in blocks:
        print(f"  - {block['source']} -> {block['name']}")

    written = write_mmd_files(blocks)
    ok = True
    for mmd_path in written:
        print(f"Rendering {mmd_path}...")
        if not render(mmd_path):
            ok = False

    if not ok:
        return 1
    print("Done. Diagrams written to", OUTPUT_DIR)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
