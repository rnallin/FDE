#!/usr/bin/env python3
"""Deterministic metrics for sales-call transcripts (the numbers the model must not guess).

Subcommands:
  metrics  FILE... [--rep NAME]   talk share, turns, longest monologue, questions per speaker
  questions FILE --rep NAME       the rep's questions as JSON lines, for the model to label
  count    LABELS.json            aggregate SPIN / MEDDPICC labels written by the model

Transcript formats:
  - Plain text: one turn per line, "Speaker: text" (optionally "[00:01:02] Speaker: text").
  - WebVTT: cues with "00:00:01.000 --> 00:00:04.000" and lines "<v Speaker>text" or "Speaker: text".
    With VTT, talk share is by duration; otherwise by words.

Labels file for `count` (written by the model after reading `questions` output):
  {"calls": [{"call_id": "c1", "rep": "AE-1", "outcome": "won|lost|open|null",
              "spin": {"q1": "S", "q2": "P", "q3": "I", "q4": "N"},
              "meddpicc": {"metrics": 2, "economic_buyer": 0, "decision_criteria": 1,
                           "decision_process": 1, "paper_process": 0,
                           "identify_pain": 2, "champion": 1, "competition": 0},
              "next_step_dated": true}]}
Standard library only.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from collections import defaultdict
from typing import Any

TS = re.compile(r"^(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{3}\s*-->\s*(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{3}")
VOICE = re.compile(r"^<v\s+([^>]+)>(.*?)(</v>)?$")
SPEAKER = re.compile(r"^(?:\[[\d:.,]+\]\s*)?([^:\[\]]{1,40}):\s+(.*)$")
SPIN_KEYS = ("S", "P", "I", "N")
MEDDPICC_KEYS = (
    "metrics", "economic_buyer", "decision_criteria", "decision_process",
    "paper_process", "identify_pain", "champion", "competition",
)


def _seconds(stamp: str) -> float:
    parts = stamp.replace(",", ".").split(":")
    parts = [float(p) for p in parts]
    while len(parts) < 3:
        parts.insert(0, 0.0)
    h, m, s = parts
    return h * 3600 + m * 60 + s


def parse(path: str) -> list[dict[str, Any]]:
    """Return turns: [{speaker, text, seconds|None}] with consecutive same-speaker lines merged."""
    with open(path, encoding="utf-8", errors="replace") as fh:
        lines = [ln.rstrip("\n") for ln in fh]
    turns: list[dict[str, Any]] = []
    pending_dur: float | None = None
    for ln in lines:
        s = ln.strip()
        if not s or s == "WEBVTT" or s.isdigit() or s.startswith("NOTE"):
            continue
        if TS.match(s):
            a, b = [p.strip().split(" ")[0] for p in s.split("-->")]
            pending_dur = max(0.0, _seconds(b) - _seconds(a))
            continue
        m = VOICE.match(s) or SPEAKER.match(s)
        if not m:
            if turns:  # continuation line
                turns[-1]["text"] += " " + s
            continue
        speaker, text = m.group(1).strip(), m.group(2).strip()
        if turns and turns[-1]["speaker"] == speaker:
            turns[-1]["text"] += " " + text
            if pending_dur is not None:
                turns[-1]["seconds"] = (turns[-1]["seconds"] or 0) + pending_dur
        else:
            turns.append({"speaker": speaker, "text": text, "seconds": pending_dur})
        pending_dur = None
    return turns


def questions_of(text: str) -> list[str]:
    parts = re.split(r"(?<=[?.!])\s+", text)
    return [p.strip() for p in parts if p.strip().endswith("?")]


def metrics(path: str, rep: str | None) -> dict[str, Any]:
    turns = parse(path)
    by: dict[str, dict[str, Any]] = defaultdict(lambda: {"words": 0, "seconds": 0.0, "turns": 0, "questions": 0, "longest_monologue_words": 0})
    use_time = any(t["seconds"] for t in turns)
    for t in turns:
        w = len(t["text"].split())
        d = by[t["speaker"]]
        d["words"] += w
        d["seconds"] += t["seconds"] or 0
        d["turns"] += 1
        d["questions"] += len(questions_of(t["text"]))
        d["longest_monologue_words"] = max(d["longest_monologue_words"], w)
    total = sum(d["seconds"] if use_time else d["words"] for d in by.values()) or 1
    for d in by.values():
        d["talk_share"] = round((d["seconds"] if use_time else d["words"]) / total, 3)
        d["seconds"] = round(d["seconds"], 1)
    out: dict[str, Any] = {
        "call_id": os.path.splitext(os.path.basename(path))[0],
        "basis": "duration" if use_time else "words",
        "turns": len(turns),
        "speakers": dict(by),
    }
    if rep:
        if rep not in by:
            out["warning"] = f"rep '{rep}' not found; speakers: {sorted(by)}"
        else:
            r = by[rep]
            out["rep"] = {"name": rep, "talk_share": r["talk_share"], "questions": r["questions"],
                          "longest_monologue_words": r["longest_monologue_words"]}
    return out


def cmd_questions(path: str, rep: str) -> None:
    n = 0
    for i, t in enumerate(parse(path)):
        if t["speaker"] != rep:
            continue
        for q in questions_of(t["text"]):
            n += 1
            print(json.dumps({"id": f"q{n}", "turn": i, "question": q}, ensure_ascii=False))


def cmd_count(labels_path: str) -> dict[str, Any]:
    doc = json.load(open(labels_path, encoding="utf-8"))
    per_rep: dict[str, dict[str, Any]] = defaultdict(lambda: {"calls": 0, "spin": {k: 0 for k in SPIN_KEYS}, "meddpicc_sum": {k: 0 for k in MEDDPICC_KEYS}, "next_step_dated": 0, "outcomes": defaultdict(int)})
    calls_out = []
    for c in doc.get("calls", []):
        spin = {k: 0 for k in SPIN_KEYS}
        for v in (c.get("spin") or {}).values():
            if v in spin:
                spin[v] += 1
        med = {k: int((c.get("meddpicc") or {}).get(k, 0)) for k in MEDDPICC_KEYS}
        med_score = round(sum(med.values()) / (2 * len(MEDDPICC_KEYS)), 3)
        total_q = sum(spin.values())
        calls_out.append({"call_id": c.get("call_id"), "rep": c.get("rep"), "spin": spin,
                          "implication_need_share": round((spin["I"] + spin["N"]) / total_q, 3) if total_q else None,
                          "meddpicc_score": med_score, "gaps": [k for k, v in med.items() if v == 0],
                          "next_step_dated": bool(c.get("next_step_dated"))})
        r = per_rep[c.get("rep") or "?"]
        r["calls"] += 1
        for k in SPIN_KEYS:
            r["spin"][k] += spin[k]
        for k in MEDDPICC_KEYS:
            r["meddpicc_sum"][k] += med[k]
        r["next_step_dated"] += 1 if c.get("next_step_dated") else 0
        r["outcomes"][str(c.get("outcome"))] += 1
    reps = {}
    for name, r in per_rep.items():
        n = r["calls"]
        tq = sum(r["spin"].values())
        reps[name] = {
            "calls": n,
            "spin_totals": r["spin"],
            "implication_need_share": round((r["spin"]["I"] + r["spin"]["N"]) / tq, 3) if tq else None,
            "meddpicc_avg_by_element": {k: round(v / n, 2) for k, v in r["meddpicc_sum"].items()},
            "next_step_dated_rate": round(r["next_step_dated"] / n, 3),
            "outcomes": dict(r["outcomes"]),
            "small_sample": n < 10,
        }
    return {"calls": calls_out, "reps": reps}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    m = sub.add_parser("metrics")
    m.add_argument("files", nargs="+")
    m.add_argument("--rep")
    q = sub.add_parser("questions")
    q.add_argument("file")
    q.add_argument("--rep", required=True)
    c = sub.add_parser("count")
    c.add_argument("labels")
    args = ap.parse_args(argv)
    if args.cmd == "metrics":
        print(json.dumps([metrics(f, args.rep) for f in args.files], ensure_ascii=False, indent=2))
    elif args.cmd == "questions":
        cmd_questions(args.file, args.rep)
    else:
        print(json.dumps(cmd_count(args.labels), ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
