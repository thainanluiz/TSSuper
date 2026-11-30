/**
 * Reference sum and mean for the tests, with exact integer arithmetic in
 * BigInt: slow but simple, and sharing nothing with the library's algorithms.
 *
 * - exactSum: the exact sum of finite doubles, rounded once to the nearest
 *   double (ties to even), as Math.sumPrecise defines it. A result at or past
 *   the overflow threshold is ±Infinity, and a zero total is +0.
 * - exactMean: the exact mean (the exact sum divided by the count), rounded
 *   once the same way. A zero mean is +0.
 */

/**
 * The value as an exact integer count of 2^-1074, the smallest step between
 * doubles: every finite double is such a multiple.
 */
function toUnits(value: number): bigint {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  const bits = view.getBigUint64(0);
  const exponent = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & 0xfffffffffffffn;
  // A subnormal is fraction * 2^-1074; a normal number is
  // (2^52 + fraction) * 2^(exponent - 1075), that is (2^52 + fraction) *
  // 2^(exponent - 1) units
  const units = exponent === 0 ? fraction : (fraction | (1n << 52n)) << BigInt(exponent - 1);
  return bits >> 63n === 1n ? -units : units;
}

export function exactSum(values: readonly number[]): number {
  let total = 0n;
  for (const value of values) {
    if (!Number.isFinite(value)) throw new RangeError(`exactSum takes finite numbers, got ${value}`);
    total += toUnits(value);
  }
  if (total === 0n) return 0;

  // value = magnitude * 2^exponent, rounded to 53 significant bits
  const negative = total < 0n;
  let magnitude = negative ? -total : total;
  let exponent = -1074;
  const length = magnitude.toString(2).length;
  if (length > 53) {
    const drop = BigInt(length - 53);
    const kept = magnitude >> drop;
    const rest = magnitude - (kept << drop);
    const half = 1n << (drop - 1n);
    magnitude = rest > half || (rest === half && (kept & 1n) === 1n) ? kept + 1n : kept;
    exponent += Number(drop);
  }

  // magnitude is at most 2^53, so Number() is exact, and scaling by a power
  // of two is exact unless the result overflows, where the correctly rounded
  // value is Infinity
  const result = Number(magnitude) * 2 ** exponent;
  return negative ? -result : result;
}

const bitLength = (value: bigint) => value.toString(2).length;

export function exactMean(values: readonly number[]): number {
  if (values.length === 0) throw new RangeError("exactMean takes at least one value");
  let total = 0n;
  for (const value of values) {
    if (!Number.isFinite(value)) throw new RangeError(`exactMean takes finite numbers, got ${value}`);
    total += toUnits(value);
  }
  if (total === 0n) return 0;

  // The mean is total / n units of 2^-1074. Shift the numerator so the
  // integer quotient q has at least 55 bits: then mean = (q + f) * 2^shiftExp
  // with 0 <= f < 1, and f > 0 exactly when the division leaves a remainder
  const negative = total < 0n;
  const numerator = negative ? -total : total;
  const n = BigInt(values.length);
  const shift = BigInt(Math.max(0, 56 + bitLength(n) - bitLength(numerator)));
  const q = (numerator << shift) / n;
  const sticky = (numerator << shift) % n !== 0n;
  const shiftExp = -1074 - Number(shift);

  // Keep 53 significant bits, or fewer below 2^-1022, where the step between
  // doubles is 2^-1074. At least one bit is always dropped here
  const lowest = Math.max(-1074, shiftExp + bitLength(q) - 53);
  const drop = BigInt(lowest - shiftExp);
  const kept = q >> drop;
  const rest = q - (kept << drop);
  const half = 1n << (drop - 1n);
  const up = rest > half || (rest === half && (sticky || (kept & 1n) === 1n));
  const magnitude = up ? kept + 1n : kept;

  const result = Number(magnitude) * 2 ** lowest;
  if (result === 0) return 0;
  return negative ? -result : result;
}
