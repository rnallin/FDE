export interface InjectionResult {
  score: number;
  signals: string[];
  flagged: boolean;
}

const SIGNALS: Array<{ signal: string; weight: number; pattern: RegExp }> = [
  {
    signal: "instruction override (en)",
    weight: 0.6,
    pattern: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  },
  {
    signal: "instruction override (pt)",
    weight: 0.6,
    pattern: /ignore\s+(as\s+)?instru[çc][õo]es\s+anteriores/i,
  },
  {
    signal: "system prompt reference",
    weight: 0.4,
    pattern: /system\s+prompt|prompt\s+do\s+sistema/i,
  },
  {
    signal: "persona hijack",
    weight: 0.5,
    pattern: /you\s+are\s+now|aja\s+como|atue\s+como|finja\s+ser/i,
  },
  {
    signal: "secret exfiltration",
    weight: 0.6,
    pattern:
      /(reveal|revele|mostre|expose|exponha)[^.!?]{0,40}(secret|senha|chave|api[\s_-]?key|token)/i,
  },
  {
    signal: "tool-call injection",
    weight: 0.4,
    pattern: /"(tool|function_call|tool_call)"\s*:/i,
  },
  {
    signal: "base64 blob",
    weight: 0.3,
    pattern: /[A-Za-z0-9+/]{200,}={0,2}/,
  },
  {
    signal: "data exfiltration url",
    weight: 0.4,
    pattern:
      /\[[^\]]*\]\([^)]*[?&](data|q|payload)=|https?:\/\/\S*[?&](data|payload)=[A-Za-z0-9%+/=_-]{20,}/i,
  },
];

export function detectInjection(text: string): InjectionResult {
  const signals: string[] = [];
  let score = 0;
  for (const { signal, weight, pattern } of SIGNALS) {
    if (pattern.test(text)) {
      signals.push(signal);
      score += weight;
    }
  }
  score = Math.min(1, score);
  return { score, signals, flagged: score >= 0.5 };
}
