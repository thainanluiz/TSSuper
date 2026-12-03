/**
 * Reference decimal sum and mean for the tests of sumDecimal and meanDecimal,
 * in BigInt: slow but simple, and sharing nothing with the library.
 *
 * Each number counts as JavaScript prints it (String(x)): "0.1" is exactly one
 * tenth, "1e+21" is 10^21. The values are added exactly, as a fraction, and the
 * result (the sum, or the sum divided by the count) is rounded once to the
 * nearest double, ties to even. A zero result is +0, also when a negative
 * value rounds to zero; a result at or past MAX_VALUE + 2^970 (the middle
 * between MAX_VALUE and 2^1024) is ±Infinity.
 *
 * Unlike the library, it reads each String(x) whole, as one bigint, and
 * rounds bit by bit, never through Number() of a long decimal text (which the
 * spec makes exact only up to 20 significant digits).
 */

/** An exact fraction, num / den, with den > 0. */
export type Fraction = { num: bigint; den: bigint };

const PRINTED = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/;

/** The number as JavaScript prints it, as coefficient * 10^exponent. */
export function decimalOf(value: number): { coefficient: bigint; exponent: number } {
  const match = PRINTED.exec(String(value));
  if (!match || !Number.isFinite(value)) throw new RangeError(`decimalOf takes finite numbers, got ${value}`);
  const [, sign, whole = "", fraction = "", exponent = "0"] = match;
  const coefficient = BigInt(whole + fraction) * (sign === "-" ? -1n : 1n);
  return { coefficient, exponent: Number(exponent) - fraction.length };
}

/** The exact decimal sum of the values, divided by `divisor`, as a fraction. */
export function decimalFraction(values: readonly number[], divisor = 1): Fraction {
  const parts = values.map(decimalOf);
  // A loop, not Math.min(...): a spread of 200,000 arguments overflows the stack
  let lowest = 0;
  for (const { exponent } of parts) if (exponent < lowest) lowest = exponent;
  let num = 0n;
  for (const { coefficient, exponent } of parts) num += coefficient * 10n ** BigInt(exponent - lowest);
  return { num, den: 10n ** BigInt(-lowest) * BigInt(divisor) };
}

const bitLength = (value: bigint) => (value === 0n ? 0 : value.toString(2).length);

/** The fraction rounded to the nearest double, ties to even; +0 for zero. */
export function roundFraction({ num, den }: Fraction): number {
  if (num === 0n) return 0;
  const negative = num < 0n;
  const n = negative ? -num : num;
  // e such that 2^e <= n / den < 2^(e + 1)
  let e = bitLength(n) - bitLength(den);
  const atLeast = (power: number) => (power >= 0 ? n >= den << BigInt(power) : n << BigInt(-power) >= den);
  if (!atLeast(e)) e--;
  if (e > 1023) return negative ? -Infinity : Infinity;
  // The step between doubles around the value is 2^ulp
  const ulp = Math.max(e - 52, -1074);
  const scaledNum = ulp >= 0 ? n : n << BigInt(-ulp);
  const scaledDen = ulp >= 0 ? den << BigInt(ulp) : den;
  let q = scaledNum / scaledDen;
  const twice = 2n * (scaledNum % scaledDen);
  if (twice > scaledDen || (twice === scaledDen && (q & 1n) === 1n)) q++;
  // q <= 2^53, so Number(q) is exact, and the power of two scales it exactly
  // (or overflows to Infinity, the correctly rounded value)
  const result = Number(q) * 2 ** ulp;
  // A negative value that rounds to zero is +0, never -0
  if (result === 0) return 0;
  return negative ? -result : result;
}

export function decimalSum(values: readonly number[]): number {
  return roundFraction(decimalFraction(values));
}

export function decimalMean(values: readonly number[]): number {
  if (values.length === 0) throw new RangeError("decimalMean takes at least one value");
  return roundFraction(decimalFraction(values, values.length));
}

/** The exact decimal sum as text, such as "3e-1", for a cross-check with Number(). */
export function exactDecimalText(values: readonly number[]): string {
  const { num, den } = decimalFraction(values);
  return `${num}e-${den.toString().length - 1}`;
}

// --- To prove a rounding: the exact fraction against the result and the two
// doubles next to it, all as exact fractions

const bitsOf = (value: number) => {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  return view.getBigUint64(0);
};

const fromBits = (bits: bigint) => {
  const view = new DataView(new ArrayBuffer(8));
  view.setBigUint64(0, bits);
  return view.getFloat64(0);
};

/** A finite double as an exact count of 2^-1074. */
function units(value: number): bigint {
  const bits = bitsOf(value);
  const exponent = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & 0xfffffffffffffn;
  const count = exponent === 0 ? fraction : (fraction | (1n << 52n)) << BigInt(exponent - 1);
  return bits >> 63n === 1n ? -count : count;
}

const TWO_1074 = 1n << 1074n;
const absolute = (value: bigint) => (value < 0n ? -value : value);

/** |num / den - x|, as a fraction over den * 2^1074. */
const distance = ({ num, den }: Fraction, x: number) => absolute(num * TWO_1074 - units(x) * den);

/**
 * Why `result` is not the fraction rounded to the nearest double, ties to even
 * (+0 for zero, ±Infinity past the overflow threshold), or null if it is.
 */
export function roundingProblem(fraction: Fraction, result: number): string | null {
  const { num, den } = fraction;
  // At or past MAX_VALUE + 2^970 the nearest double is ±Infinity; a finite
  // result there is wrong even if no finite neighbour is nearer
  const threshold = units(Number.MAX_VALUE) + (1n << (970n + 1074n));
  const past = absolute(num) * TWO_1074 >= threshold * den;
  if (!Number.isFinite(result)) {
    return past && (result > 0) === num > 0n ? null : `${result} below the overflow threshold`;
  }
  if (past) return `${result} for a value past the overflow threshold`;
  if (Object.is(result, -0)) return "-0 instead of 0";
  // Zero only for an exact zero, or a value within half of MIN_VALUE (2^-1075)
  if (result === 0) return 2n * absolute(num) * TWO_1074 <= den ? null : "0 for a value above 2^-1075";
  const here = distance(fraction, result);
  // The two doubles next to the result (one may be 0 or infinite)
  for (const other of [fromBits(bitsOf(result) + 1n), fromBits(bitsOf(result) - 1n)]) {
    if (!Number.isFinite(other)) continue;
    const there = distance(fraction, other);
    if (there < here) return `${other} is nearer than ${result}`;
    // A tie: the result must be the one whose significand is even (the last
    // bit of the 64, for a normal or a subnormal number)
    if (there === here && (bitsOf(result) & 1n) === 1n) return `a tie between ${result} and ${other}, and ${result} is odd`;
  }
  return null;
}
