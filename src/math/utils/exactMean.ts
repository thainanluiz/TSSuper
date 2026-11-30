import { type PartialSums, exactAdd, exactRound } from "./exactSum";

// Number.MAX_VALUE, 2 ** -64, 2 ** 64, 2 ** 960 and 2 ** 16, written out.
// Bundlers drop an unused top-level constant only when it is a plain literal:
// one built with an operator or a property read stays in the bundle of an app
// that imports only another function of this module.
const MAX_VALUE = 1.7976931348623157e308;
const TWO_POW_MINUS_64 = 5.421010862427522e-20;
const TWO_POW_64 = 18446744073709551616;
const TWO_POW_960 = 9.7453140114e288;
const TWO_POW_16 = 65536;

/**
 * The next number after `x` (finite) toward +Infinity (`direction` 1) or
 * -Infinity (`direction` -1). The bits of a nonzero number, read as an
 * integer, grow with its magnitude, so one more or one less is the next
 * number away from zero or toward it.
 */
function nextNumber(x: number, direction: number, view: DataView): number {
  if (x === 0) return direction * 5e-324;
  view.setFloat64(0, x);
  view.setBigUint64(0, view.getBigUint64(0) + (x > 0 === direction > 0 ? 1n : -1n));
  return view.getFloat64(0);
}

/**
 * Add -(c * n) to `sums`, exactly. `c` is split into two halves of at most 27
 * significant bits by clearing the low bits of its significand, and `n`
 * (below 2^32, an array length) into two of at most 16, so each of the four
 * products is exact. If one of them overflows, which happens only when
 * `c * n` is near or beyond Number.MAX_VALUE, `c` is subtracted `n` times
 * instead.
 */
function subtractProduct(sums: PartialSums, c: number, n: number, view: DataView): void {
  view.setFloat64(0, c);
  view.setUint32(4, view.getUint32(4) & 0xf8000000);
  const cHigh = view.getFloat64(0);
  const cLow = c - cHigh;
  const nLow = n % TWO_POW_16;
  const nHigh = n - nLow;
  const products = [cHigh * nHigh, cHigh * nLow, cLow * nHigh, cLow * nLow];
  if (products.every((product) => Number.isFinite(product))) {
    for (const product of products) exactAdd(sums, -product);
  } else {
    for (let i = 0; i < n; i++) exactAdd(sums, -c);
  }
}

/**
 * The exact mean of a non-empty array of finite numbers, rounded once to the
 * nearest number (ties to even). Never -0, and always finite. The values must
 * already be validated.
 *
 * The sum S of the values is kept exactly. An estimate q, within a few units
 * in the last place of S / n, is then moved one number at a time to the
 * correctly rounded mean, deciding each step by the sign of an exact
 * difference: S - q * n says on which side of q the mean is, and
 * 2S - (q + next) * n on which side of the midpoint between q and the next
 * number. Both differences are multiples of 2^-1074, so a nonzero one never
 * rounds to 0 and its sign is exact.
 */
export function exactMean(values: readonly number[]): number {
  const n = values.length;
  const sums: PartialSums = { partials: [], overflow: 0 };
  for (let i = 0; i < n; i++) exactAdd(sums, values[i]!);
  const view = new DataView(new ArrayBuffer(8));

  // The estimate: the rounded sum divided by n. When the sum is beyond the
  // range of numbers, the same at a scale of 2^-64; the mean itself is never
  // beyond the largest value, so the estimate is kept within ±MAX_VALUE.
  let q = exactRound(sums) / n;
  if (!Number.isFinite(q)) {
    const scaled: PartialSums = { partials: [], overflow: 0 };
    for (const partial of sums.partials) exactAdd(scaled, partial * TWO_POW_MINUS_64);
    exactAdd(scaled, sums.overflow * TWO_POW_960);
    q = Math.min(Math.max((exactRound(scaled) / n) * TWO_POW_64, -MAX_VALUE), MAX_VALUE);
  }

  // The side of q the mean is on: the sign of S - q * n
  const difference: PartialSums = { partials: sums.partials.slice(), overflow: sums.overflow };
  subtractProduct(difference, q, n, view);
  const direction = Math.sign(exactRound(difference));

  if (direction !== 0) {
    for (;;) {
      const next = nextNumber(q, direction, view);
      // The mean is never beyond the largest value, so q stops at ±MAX_VALUE
      if (!Number.isFinite(next)) break;

      // The side of the midpoint between q and next the mean is on, seen
      // from q: the sign of 2S - (q + next) * n, times the direction
      const twice: PartialSums = { partials: sums.partials.slice(), overflow: 2 * sums.overflow };
      for (const partial of sums.partials) exactAdd(twice, partial);
      subtractProduct(twice, q, n, view);
      subtractProduct(twice, next, n, view);
      const side = Math.sign(exactRound(twice)) * direction;

      // Past the midpoint: next is closer, and the mean may be past it too
      if (side > 0) {
        q = next;
        continue;
      }
      // Exactly on the midpoint: round to even, the number whose last bit is 0
      if (side === 0) {
        view.setFloat64(0, q);
        if (view.getUint8(7) & 1) q = next;
      }
      break;
    }
  }

  return q === 0 ? 0 : q;
}
