// Small seeded RNG + helpers so the seed is deterministic run-to-run.

export type Rng = () => number;

/** mulberry32 — tiny, fast, good-enough seeded PRNG. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] inclusive. */
export function randInt(rng: Rng, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/** Float in [min, max). */
export function randFloat(rng: Rng, min: number, max: number): number {
  return rng() * (max - min) + min;
}

/** Random element of an array. */
export function pick<T>(rng: Rng, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

/** True with probability p. */
export function chance(rng: Rng, p: number): boolean {
  return rng() < p;
}

/** Weighted pick: [[item, weight], ...]. */
export function pickWeighted<T>(rng: Rng, items: ReadonlyArray<readonly [T, number]>): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let roll = rng() * total;
  for (const [item, w] of items) {
    roll -= w;
    if (roll <= 0) return item;
  }
  return items[items.length - 1][0];
}

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(rng: Rng, arr: readonly T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Random Date between from and to. */
export function randDate(rng: Rng, from: Date, to: Date): Date {
  return new Date(from.getTime() + rng() * (to.getTime() - from.getTime()));
}

/** d + days (may be negative). */
export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86_400_000);
}

/** Value jittered by ±pct (0.15 = ±15%). */
export function jitterPct(rng: Rng, value: number, pct: number): number {
  return value * (1 + (rng() * 2 - 1) * pct);
}

/** Round to 2 decimals (money). */
export function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

const DEVANAGARI = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];

/** Convert latin digits in a number/string to Devanagari digits. */
export function dev(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => DEVANAGARI[Number(d)]);
}
