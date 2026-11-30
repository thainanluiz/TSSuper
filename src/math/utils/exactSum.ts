// 2 ** 1023, Number.MAX_VALUE and 2 ** 970, written out. Bundlers drop an
// unused top-level constant only when it is a plain literal: one built with an
// operator or a property read stays in the bundle of an app that imports only
// another function of this module.
const TWO_POW_1023 = 8.98846567431158e307;
const MAX_VALUE = 1.7976931348623157e308;
// Half the gap between Number.MAX_VALUE and the next number below it
const HALF_MAX_ULP = 9.9792015476736e291;

/**
 * A sum kept exactly, as in Shewchuk's algorithm (the one of Python's
 * `math.fsum`), with the overflow handling of the `Math.sumPrecise` proposal:
 * `overflow * 2^1024` plus the sum of `partials`, which are non-overlapping
 * nonzero numbers, from the smallest magnitude to the largest. A step that
 * overflows moves 2^1024 into `overflow`, so nothing is lost.
 */
export type PartialSums = { partials: number[]; overflow: number };

/** Add a finite number to `sums`, exactly. */
export function exactAdd(sums: PartialSums, value: number): void {
  const partials = sums.partials;
  let x = value;
  let used = 0;
  for (let j = 0; j < partials.length; j++) {
    let y = partials[j]!;
    if (Math.abs(x) < Math.abs(y)) {
      const swap = x;
      x = y;
      y = swap;
    }
    let hi = x + y;
    if (hi === Infinity || hi === -Infinity) {
      // Move 2^1024 out of x into overflow. |x| >= 2^1023 here, so both
      // subtractions are exact, and x + y can't overflow afterwards.
      const sign = hi > 0 ? 1 : -1;
      sums.overflow += sign;
      x = x - sign * TWO_POW_1023 - sign * TWO_POW_1023;
      if (Math.abs(x) < Math.abs(y)) {
        const swap = x;
        x = y;
        y = swap;
      }
      hi = x + y;
    }
    // Two-sum: hi + lo is exactly x + y, since |x| >= |y|
    const lo = y - (hi - x);
    if (lo !== 0) partials[used++] = lo;
    x = hi;
  }
  partials.length = used;
  if (x !== 0) partials.push(x);
}

/**
 * The exact value of `sums`, rounded once to the nearest number (ties to
 * even). It is ±Infinity only when that rounded value is beyond
 * Number.MAX_VALUE, and never -0: zeros are never kept as partials, and the
 * result starts from +0. `sums` is not changed.
 */
export function exactRound(sums: PartialSums): number {
  let partials = sums.partials;
  const overflow = sums.overflow;
  let n = partials.length - 1;
  let hi = 0;
  let lo = 0;

  if (overflow !== 0) {
    const next = n >= 0 ? partials[n--]! : 0;
    // The partials add up to less than 2^1024 in absolute value, so more than
    // one 2^1024, or one with a partial of the same sign, is beyond the range
    if (
      Math.abs(overflow) > 1 ||
      (overflow > 0 && next > 0) ||
      (overflow < 0 && next < 0)
    ) {
      return overflow > 0 ? Infinity : -Infinity;
    }
    // overflow * 2^1024 + next, computed at half scale to stay finite
    const x = overflow * TWO_POW_1023;
    const y = next / 2;
    hi = x + y;
    lo = (y - (hi - x)) * 2;
    if (Math.abs(2 * hi) === Infinity) {
      // Halfway between Number.MAX_VALUE and 2^1024 rounds to infinity (ties
      // to even), unless the remaining partials pull the sum below halfway
      if (hi > 0) {
        return hi === TWO_POW_1023 && lo === -HALF_MAX_ULP && n >= 0 && partials[n]! < 0
          ? MAX_VALUE
          : Infinity;
      }
      return hi === -TWO_POW_1023 && lo === HALF_MAX_ULP && n >= 0 && partials[n]! > 0
        ? -MAX_VALUE
        : -Infinity;
    }
    if (lo !== 0) {
      // Put lo back where next was, in a copy, so sums stays unchanged
      partials = partials.slice();
      partials[++n] = lo;
      lo = 0;
    }
    hi *= 2;
  }

  // Add the partials from the largest down, until a step is no longer exact
  while (n >= 0) {
    const x = hi;
    const y = partials[n--]!;
    hi = x + y;
    lo = y - (hi - x);
    if (lo !== 0) break;
  }

  // A rounding error of exactly half an ulp was rounded to even, but the next
  // partial, if it has the same sign, means the exact sum is past halfway:
  // round the other way
  if (n >= 0 && ((lo < 0 && partials[n]! < 0) || (lo > 0 && partials[n]! > 0))) {
    const y = lo * 2;
    const x = hi + y;
    if (y === x - hi) hi = x;
  }

  return hi;
}

/**
 * The exact sum of finite numbers, rounded once to the nearest number (ties
 * to even): the result of `Math.sumPrecise` for finite input, but never -0.
 * The values must already be validated as finite numbers.
 */
export function exactSum(values: readonly number[]): number {
  const sums: PartialSums = { partials: [], overflow: 0 };
  for (let i = 0; i < values.length; i++) exactAdd(sums, values[i]!);
  return exactRound(sums);
}
