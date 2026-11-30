/**
 * Seeded random input for the statistics tests: the same seed gives the same
 * numbers on every run, so a test over thousands of arrays cannot pass on
 * one run and fail on the next.
 */
import { seeded } from "./seeded";

/** The double whose 64 bits are hi and lo. */
export function fromBits(hi: number, lo: number): number {
  const view = new DataView(new ArrayBuffer(8));
  view.setUint32(0, hi);
  view.setUint32(4, lo);
  return view.getFloat64(0);
}

/** Random choices from a seed. */
export function random(seed: number) {
  const next = seeded(seed);
  const unit = () => next() / 2 ** 32;
  const int = (low: number, high: number) => low + Math.floor(unit() * (high - low + 1));
  const sign = () => (next() % 2 === 0 ? 1 : -1);
  // A number from 2^low to 2^(high + 1), with a random sign
  const wide = (low: number, high: number) => sign() * (1 + unit()) * 2 ** int(low, high);
  // Any finite double, from random bits
  const finite = () => {
    for (;;) {
      const value = fromBits(next(), next());
      if (Number.isFinite(value)) return value;
    }
  };
  const shuffle = <T>(items: T[]) => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = int(0, i);
      [items[i], items[j]] = [items[j] as T, items[i] as T];
    }
    return items;
  };
  return { next, unit, int, sign, wide, finite, shuffle };
}

/** `count` arrays from `make`, each `low` to `high` values long. */
export function arrays(
  seed: number,
  count: number,
  [low, high]: readonly [number, number],
  make: (r: ReturnType<typeof random>) => number
): number[][] {
  const r = random(seed);
  return Array.from({ length: count }, () => Array.from({ length: r.int(low, high) }, () => make(r)));
}
