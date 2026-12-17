export interface RedactResult {
  text: string;
  vault: Map<string, string>;
  counts: Record<string, number>;
}

function digits(s: string): string {
  return s.replace(/\D/g, "");
}

function allSame(d: string): boolean {
  return /^(\d)\1+$/.test(d);
}

function cpfCheckDigit(d: string, len: number): number {
  let sum = 0;
  for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
  const r = (sum * 10) % 11;
  return r === 10 ? 0 : r;
}

export function isValidCpf(value: string): boolean {
  const d = digits(value);
  if (d.length !== 11 || allSame(d)) return false;
  return (
    cpfCheckDigit(d, 9) === Number(d[9]) &&
    cpfCheckDigit(d, 10) === Number(d[10])
  );
}

function cnpjDigit(d: string, weights: number[]): number {
  let sum = 0;
  for (let i = 0; i < weights.length; i++) sum += Number(d[i]) * weights[i];
  const r = sum % 11;
  return r < 2 ? 0 : 11 - r;
}

export function isValidCnpj(value: string): boolean {
  const d = digits(value);
  if (d.length !== 14 || allSame(d)) return false;
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return cnpjDigit(d, w1) === Number(d[12]) && cnpjDigit(d, w2) === Number(d[13]);
}

export function luhnValid(value: string): boolean {
  const d = digits(value);
  if (d.length < 13 || d.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = Number(d[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

type Detector = { type: string; pattern: RegExp; valid?: (m: string) => boolean };

const DETECTORS: Detector[] = [
  {
    type: "email",
    pattern: /\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b/g,
  },
  {
    type: "cnpj",
    pattern: /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g,
    valid: isValidCnpj,
  },
  {
    type: "cpf",
    pattern: /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g,
    valid: isValidCpf,
  },
  {
    type: "credit_card",
    pattern: /\b(?:\d[ -]?){12,18}\d\b/g,
    valid: luhnValid,
  },
  {
    type: "ssn",
    pattern: /\b\d{3}-\d{2}-\d{4}\b/g,
  },
  {
    // require a + or parenthesized area code so card/order digit runs don't match
    type: "phone",
    pattern:
      /\+\d{1,3}[\s.-]?\(?\d{1,4}\)?[\s.-]?\d{3,5}[\s.-]?\d{4}|\(\d{2,4}\)\s?\d{3,5}[\s.-]?\d{4}/g,
    valid: (m) => digits(m).length >= 10,
  },
];

export function redact(input: string): RedactResult {
  const vault = new Map<string, string>();
  const originals = new Map<string, string>();
  const counts: Record<string, number> = {};
  const counters: Record<string, number> = {};
  let text = input;

  for (const { type, pattern, valid } of DETECTORS) {
    text = text.replace(pattern, (match) => {
      if (valid && !valid(match)) return match;
      const existing = originals.get(match);
      if (existing) return existing;
      const n = (counters[type] ?? 0) + 1;
      counters[type] = n;
      const placeholder = `[${type.toUpperCase()}_${n}]`;
      originals.set(match, placeholder);
      vault.set(placeholder, match);
      counts[type] = (counts[type] ?? 0) + 1;
      return placeholder;
    });
  }

  return { text, vault, counts };
}

export function restore(text: string, vault: Map<string, string>): string {
  let out = text;
  for (const [placeholder, original] of vault) {
    out = out.split(placeholder).join(original);
  }
  return out;
}
