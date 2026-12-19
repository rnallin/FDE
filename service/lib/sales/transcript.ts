/**
 * Deterministic sales-call metrics (the numbers a model must not guess).
 * TypeScript port of plugin/skills/sales-call-audit/scripts/talk_metrics.py;
 * keep both in sync (tests/sales.test.ts checks parity).
 *
 * Formats: plain text, one turn per line "Speaker: text" (optionally
 * "[00:01:02] Speaker: text"); or WebVTT, where talk share is by duration.
 */
import { pyRound } from "@/lib/roi/round";

const TS = /^(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{3}\s*-->\s*(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{3}/;
const VOICE = /^<v\s+([^>]+)>(.*?)(<\/v>)?$/;
const SPEAKER = /^(?:\[[\d:.,]+\]\s*)?([^:[\]]{1,40}):\s+(.*)$/;

export interface Turn {
  speaker: string;
  text: string;
  seconds: number | null;
}

export interface SpeakerMetrics {
  words: number;
  seconds: number;
  turns: number;
  questions: number;
  longest_monologue_words: number;
  talk_share: number;
}

export interface CallMetrics {
  basis: "duration" | "words";
  turns: number;
  speakers: Record<string, SpeakerMetrics>;
  rep?: { name: string; talk_share: number; questions: number; longest_monologue_words: number };
  warning?: string;
}


function seconds(stamp: string): number {
  const parts = stamp.replace(",", ".").split(":").map(Number);
  while (parts.length < 3) parts.unshift(0);
  const [h, m, s] = parts;
  return h * 3600 + m * 60 + s;
}

export function parseTranscript(text: string): Turn[] {
  const turns: Turn[] = [];
  let pending: number | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const s = raw.trim();
    if (!s || s === "WEBVTT" || /^\d+$/.test(s) || s.startsWith("NOTE")) continue;
    if (TS.test(s)) {
      const [a, b] = s.split("-->").map((p) => p.trim().split(" ")[0]);
      pending = Math.max(0, seconds(b) - seconds(a));
      continue;
    }
    const m = VOICE.exec(s) ?? SPEAKER.exec(s);
    if (!m) {
      if (turns.length) turns[turns.length - 1].text += " " + s;
      continue;
    }
    const speaker = m[1].trim();
    const said = m[2].trim();
    const last = turns[turns.length - 1];
    if (last && last.speaker === speaker) {
      last.text += " " + said;
      if (pending !== null) last.seconds = (last.seconds ?? 0) + pending;
    } else {
      turns.push({ speaker, text: said, seconds: pending });
    }
    pending = null;
  }
  return turns;
}

export function questionsOf(text: string): string[] {
  return text
    .split(/(?<=[?.!])\s+/)
    .map((p) => p.trim())
    .filter((p) => p.endsWith("?"));
}

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

export function callMetrics(text: string, rep?: string): CallMetrics {
  const turns = parseTranscript(text);
  const useTime = turns.some((t) => t.seconds);
  // speaker names are user text: no prototype, so '__proto__' is just a name
  const by: Record<string, SpeakerMetrics> = Object.create(null);
  for (const t of turns) {
    const d = (by[t.speaker] ??= {
      words: 0, seconds: 0, turns: 0, questions: 0, longest_monologue_words: 0, talk_share: 0,
    });
    const w = words(t.text);
    d.words += w;
    d.seconds += t.seconds ?? 0;
    d.turns += 1;
    d.questions += questionsOf(t.text).length;
    d.longest_monologue_words = Math.max(d.longest_monologue_words, w);
  }
  const total =
    Object.values(by).reduce((s, d) => s + (useTime ? d.seconds : d.words), 0) || 1;
  for (const d of Object.values(by)) {
    d.talk_share = pyRound((useTime ? d.seconds : d.words) / total, 3);
    d.seconds = pyRound(d.seconds, 1);
  }
  const out: CallMetrics = { basis: useTime ? "duration" : "words", turns: turns.length, speakers: by };
  if (rep) {
    const r = by[rep];
    if (!r) out.warning = `rep '${rep}' not found; speakers: ${Object.keys(by).sort().join(", ")}`;
    else
      out.rep = {
        name: rep,
        talk_share: r.talk_share,
        questions: r.questions,
        longest_monologue_words: r.longest_monologue_words,
      };
  }
  return out;
}

/** The rep's questions, numbered q1..qn, for the model to classify. */
export function repQuestions(text: string, rep: string): Array<{ id: string; turn: number; question: string }> {
  const out: Array<{ id: string; turn: number; question: string }> = [];
  parseTranscript(text).forEach((t, i) => {
    if (t.speaker !== rep) return;
    for (const q of questionsOf(t.text)) out.push({ id: `q${out.length + 1}`, turn: i, question: q });
  });
  return out;
}
