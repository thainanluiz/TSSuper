// The sums are kept by the exponent of the last digit of what they add, from
// -324 (the 5 of 5e-324) to 308 (the 1 of 1e308): 633 exponents, each at
// index exponent + 324. MAX_SAFE is Number.MAX_SAFE_INTEGER, written out:
// bundlers drop an unused top-level constant only when it is a plain literal.
const OFFSET = 324;
const EXPONENTS = 633;
const MAX_SAFE = 9007199254740991;

/**
 * The exact sum of the decimal values of finite numbers, as `String(number)`
 * prints them, as a fraction `[numerator, denominator]` whose denominator is a
 * power of ten (1 when the sum is an integer with no decimal places to keep).
 * The values must already be validated.
 *
 * The digits of each value, at most 17, are split into two chunks, the last 8
 * and the rest (at most 13, with the zeros of a number such as 1e20 printed
 * in full), which are exact numbers. Each chunk is added to a sum kept by the
 * exponent of its last digit. A sum stays a number while it is a safe
 * integer; when adding a chunk would take it beyond, it is moved to a bigint
 * first. A safe integer prints as itself, so it is added at exponent 0 without
 * reading its text. The sums become one bigint only at the end, so the loop
 * over the values does no bigint arithmetic.
 */
export function decimalSum(values: readonly number[]): [bigint, bigint] {
  const sums = new Float64Array(EXPONENTS);
  const carried: (bigint | undefined)[] = [];
  const add = (index: number, chunk: number): void => {
    const total = sums[index]! + chunk;
    if (total > MAX_SAFE || total < -MAX_SAFE) {
      carried[index] = (carried[index] ?? 0n) + BigInt(sums[index]!);
      sums[index] = chunk;
    } else {
      sums[index] = total;
    }
  };

  for (let i = 0; i < values.length; i++) {
    const value = values[i]!;
    if (Number.isSafeInteger(value)) {
      add(OFFSET, value);
      continue;
    }

    // The digits of the absolute value, without the point and the exponent,
    // and the index of the exponent of the last one
    let digits = String(value < 0 ? -value : value);
    let index = OFFSET;
    const e = digits.indexOf("e");
    if (e !== -1) {
      index += Number(digits.slice(e + 1));
      digits = digits.slice(0, e);
    }
    const point = digits.indexOf(".");
    if (point !== -1) {
      index -= digits.length - point - 1;
      digits = digits.slice(0, point) + digits.slice(point + 1);
    }

    const sign = value < 0 ? -1 : 1;
    add(index, sign * Number(digits.slice(-8)));
    if (digits.length > 8) add(index + 8, sign * Number(digits.slice(0, -8)));
  }

  // One bigint, in units of the lowest exponent with a nonzero sum
  let numerator = 0n;
  let lowest = -1;
  for (let index = 0; index < EXPONENTS; index++) {
    const sum = BigInt(sums[index]!) + (carried[index] ?? 0n);
    if (sum !== 0n) {
      if (lowest < 0) lowest = index;
      numerator += sum * 10n ** BigInt(index - lowest);
    }
  }

  const exponent = lowest < 0 ? 0 : lowest - OFFSET;
  return exponent < 0
    ? [numerator, 10n ** BigInt(-exponent)]
    : [numerator * 10n ** BigInt(exponent), 1n];
}
