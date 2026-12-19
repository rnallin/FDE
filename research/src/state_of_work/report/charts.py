"""Static SVG charts: yearly P25–P75 band and median per indicator.

Form (dataviz skill): change over time of a distribution → one median line
(2px, categorical slot 1) over a recessive interquartile band, direct labels at
the right end instead of a legend, recessive grid, text in text inks, source
line under the plot. Each year has an invisible hit target with a native
``<title>`` tooltip (year, P25, P50, P75, n). Static file → light mode only.
"""

from __future__ import annotations

import math
from html import escape
from pathlib import Path

SURFACE = "#ffffff"
TEXT = "#191919"
TEXT_2 = "#666666"
GRID = "#e5e5e5"
SERIES = "#257de0"  # slot 1 (validated default palette)
BAND = "#cce3fd"  # sequential blue step 100: recedes toward the surface
QUARTILE = "#84b9f3"  # step 250: thin quartile edges

W, H = 720, 380
M_LEFT, M_RIGHT, M_TOP, M_BOTTOM = 64, 120, 72, 64


def fmt_num(v: float, digits: int = 1) -> str:
    s = f"{v:,.{digits}f}"
    return s.replace(",", "_").replace(".", ",").replace("_", ".")


def _nice_ticks(lo: float, hi: float, count: int = 5) -> list[float]:
    if hi <= lo:
        hi = lo + 1
    raw = (hi - lo) / count
    mag = 10 ** math.floor(math.log10(raw))
    step = next(m * mag for m in (1, 2, 2.5, 5, 10) if m * mag >= raw)
    start = math.floor(lo / step) * step
    ticks = []
    t = start
    while t < hi:
        ticks.append(round(t, 10))
        t += step
    return [*ticks, round(t, 10)]  # the last tick is never below the data


def series_chart(
    title: str,
    subtitle: str,
    unit: str,
    series: list[dict[str, float | int]],
    source: str,
) -> str:
    years = [int(p["year"]) for p in series]
    p25 = [float(p["p25"]) for p in series]
    p50 = [float(p["p50"]) for p in series]
    p75 = [float(p["p75"]) for p in series]
    ns = [int(p["n"]) for p in series]
    lo = min(0.0, min(p25))
    ticks = _nice_ticks(lo, max(p75))
    y0, y1 = ticks[0], ticks[-1]
    pw, ph = W - M_LEFT - M_RIGHT, H - M_TOP - M_BOTTOM

    def x(year: int) -> float:
        span = max(1, years[-1] - years[0])
        return M_LEFT + (year - years[0]) / span * pw

    def y(v: float) -> float:
        return M_TOP + (1 - (v - y0) / (y1 - y0)) * ph

    def path(vals: list[float]) -> str:
        return " ".join(
            f"{'M' if i == 0 else 'L'}{x(yr):.1f},{y(v):.1f}"
            for i, (yr, v) in enumerate(zip(years, vals, strict=True))
        )

    band = (
        " ".join(
            f"{'M' if i == 0 else 'L'}{x(yr):.1f},{y(v):.1f}"
            for i, (yr, v) in enumerate(zip(years, p75, strict=True))
        )
        + " "
        + " ".join(
            f"L{x(yr):.1f},{y(v):.1f}" for yr, v in reversed(list(zip(years, p25, strict=True)))
        )
        + " Z"
    )
    out = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}"'
        f' role="img" aria-labelledby="t d" font-family="system-ui, -apple-system, Segoe UI, sans-serif">',
        f'<title id="t">{escape(title)}</title>',
        f'<desc id="d">{escape(subtitle)}. Mediana (P50) e faixa entre P25 e P75 por ano,'
        f" {years[0]}–{years[-1]}.</desc>",
        f'<rect width="{W}" height="{H}" fill="{SURFACE}"/>',
        f'<text x="{M_LEFT}" y="28" font-size="16" font-weight="600" fill="{TEXT}">{escape(title)}</text>',
        f'<text x="{M_LEFT}" y="48" font-size="12" fill="{TEXT_2}">{escape(subtitle)}</text>',
    ]
    digits = 0 if (y1 - y0) >= 20 else 1
    for t in ticks:
        out.append(
            f'<line x1="{M_LEFT}" x2="{M_LEFT + pw}" y1="{y(t):.1f}" y2="{y(t):.1f}" stroke="{GRID}" stroke-width="1"/>'
        )
        out.append(
            f'<text x="{M_LEFT - 8}" y="{y(t) + 4:.1f}" font-size="11" fill="{TEXT_2}" text-anchor="end">'
            f"{fmt_num(t, digits)}</text>"
        )
    out.append(
        f'<text x="{M_LEFT - 8}" y="{M_TOP - 12}" font-size="11" fill="{TEXT_2}" text-anchor="end">{escape(unit)}</text>'
    )
    for yr in years:
        if yr % 5 == 0 or yr in (years[0], years[-1]):
            out.append(
                f'<text x="{x(yr):.1f}" y="{M_TOP + ph + 18}" font-size="11" fill="{TEXT_2}" text-anchor="middle">{yr}</text>'
            )
    out += [
        f'<path d="{band}" fill="{BAND}" stroke="none"/>',
        f'<path d="{path(p75)}" fill="none" stroke="{QUARTILE}" stroke-width="1"/>',
        f'<path d="{path(p25)}" fill="none" stroke="{QUARTILE}" stroke-width="1"/>',
        f'<path d="{path(p50)}" fill="none" stroke="{SERIES}" stroke-width="2" stroke-linejoin="round"/>',
        f'<circle cx="{x(years[-1]):.1f}" cy="{y(p50[-1]):.1f}" r="4" fill="{SERIES}" stroke="{SURFACE}" stroke-width="2"/>',
    ]
    # direct labels at the right end, nudged apart so they never collide
    labels = [("P75", p75[-1]), (f"Mediana {fmt_num(p50[-1])}", p50[-1]), ("P25", p25[-1])]
    ys = [y(v) for _, v in labels]
    for i in range(1, len(ys)):
        ys[i] = max(ys[i], ys[i - 1] + 14)
    ys[-1] = min(ys[-1], y(y0) - 4)  # keep clear of the year labels
    for i in range(len(ys) - 2, -1, -1):
        ys[i] = min(ys[i], ys[i + 1] - 14)
    for (label, _), ly in zip(labels, ys, strict=True):
        weight = ' font-weight="600"' if label.startswith("Mediana") else ""
        out.append(
            f'<text x="{x(years[-1]) + 10:.1f}" y="{ly + 4:.1f}" font-size="11" fill="{TEXT}"{weight}>{escape(label)}</text>'
        )
    # hover layer: one hit target per year, wider than the mark
    step = pw / max(1, len(years) - 1)
    for yr, a, b, c, n in zip(years, p25, p50, p75, ns, strict=True):
        tip = f"{yr}: P25 {fmt_num(a)} · P50 {fmt_num(b)} · P75 {fmt_num(c)} {unit} (n = {n})"
        out.append(
            f'<rect x="{x(yr) - step / 2:.1f}" y="{M_TOP}" width="{step:.1f}" height="{ph}" fill="transparent">'
            f"<title>{escape(tip)}</title></rect>"
        )
    out.append(
        f'<text x="{M_LEFT}" y="{H - 16}" font-size="10" fill="{TEXT_2}">{escape(source)}'
        f" · n por ano: {min(ns)}–{max(ns)} companhias</text>"
    )
    out.append("</svg>")
    return "\n".join(out) + "\n"


def write_chart(path: Path, svg: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(svg, encoding="utf-8")
    return path
