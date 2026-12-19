/**
 * Python's round(): exact ties go to the even digit. The TS ports of the
 * plugin scripts (scenarios, transcript metrics) use it so both sides print
 * the same numbers (0.0625 → 0.062, not 0.063).
 */
export function pyRound(v: number, digits: number): number {
  const f = 10 ** digits;
  const x = v * f;
  let r = Math.round(x);
  if (Math.abs(x % 1) === 0.5 && r % 2 !== 0) r -= 1;
  return r / f;
}
