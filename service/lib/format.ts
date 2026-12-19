/** pt-BR formatting for the UI. Pure: safe in client components. */
export const brl = (v: number, digits = 0) =>
  v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
/** "R$ 10,3 mi", "R$ 299 mil": for public pages, where cents and units are noise. */
export const brlShort = (v: number) =>
  v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    notation: "compact",
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.abs(v) >= 1e6 ? 1 : 0,
  });
export const times = (v: number) =>
  `${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`;
export const int = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
export const usd = (v: number) =>
  `US$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const num = (v: number, digits = 1) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const pct = (v: number, digits = 1) =>
  `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: digits })}%`;

/** Servers run in UTC; people read Brasília time. */
export const dateTime = (d: Date) =>
  d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
/** "2026-12-19" → "19/12/2026", without a timezone shift. */
export const day = (iso: string) => iso.split("-").reverse().join("/");
