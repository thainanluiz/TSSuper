import { checkValues } from "../utils/checkValues";
import { decimalSum } from "../utils/decimalSum";
import { roundQuotient } from "../utils/roundQuotient";

/**
 * The arithmetic mean of an array of numbers by their decimal values, as
 * JavaScript prints them: the exact mean, rounded once to the nearest number.
 *
 * @remarks
 * **Decimal values.** JavaScript stores numbers in binary, and most decimal
 * fractions have no exact binary value: `0.1` is stored as
 * `0.1000000000000000055…`. `meanDecimal` reads each number by its decimal
 * value instead, as `String(number)` prints it and as {@link round} reads it,
 * so `meanDecimal([7.1, 8.2])` is `7.65` and `meanDecimal([0.1, 0.2])` is
 * `0.15`, where {@link meanBinary} gives `7.6499999999999995` and
 * `0.15000000000000002`. Use it for values that people type, read or copy in
 * decimal, such as prices, grades and measurements; see
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary | Choosing between decimal and binary}.
 * A number that is already off when it arrives stays off: `1.1 * 3` prints as
 * `3.3000000000000003`, and that is the value averaged.
 *
 * **One rounding.** The exact decimal sum is divided by the number of values
 * as a fraction, and only the result is rounded to the nearest number (ties
 * to even). A mean that has no end in decimal is fine: `[0.1, 0.2, 0.4]`
 * gives `0.23333333333333334`, the number nearest to 0.7 / 3. The mean of any
 * number of copies of a value is that value, and the order of the values
 * doesn't change the result.
 *
 * **Always finite.** The mean is never below the smallest value nor above the
 * largest one, so it is finite even when the sum is too large for a number:
 * `meanDecimal([Number.MAX_VALUE, Number.MAX_VALUE])` returns
 * `Number.MAX_VALUE`.
 *
 * **Input.** It accepts the same input as {@link sumDecimal}, except an empty
 * array, which has no mean: only an array whose elements are all finite
 * numbers. Typed arrays, sets and other iterables throw a `TypeError` without
 * being read, so spread them into an array first, as in
 * `meanDecimal([...set])`. A hole of a sparse array counts as `undefined`. The
 * values are checked before any of them is read for the mean. The array is
 * not changed. It takes about as long as {@link sumDecimal}.
 *
 * The result is never `-0`: `meanDecimal([-0])` and `meanDecimal([-0, 0])`
 * return `0`.
 *
 * Invalid input throws a `TypeError` for a value of the wrong type and a
 * `RangeError` for a value of the right type that is not allowed.
 *
 * @param values - The numbers to average, a non-empty array of finite numbers.
 *
 * @returns The mean. It is never `-0`.
 *
 * @throws `TypeError`
 * - `values must be a non-empty array`: `values` is not an array, for example missing, `null`, a typed array, a `Set` or an object with a `length`.
 * - `values[i] must be a finite number`: the element at index `i` is not a number, for example `"1"`, `null`, `undefined` or a hole of a sparse array. `i` is the index of the first invalid element.
 *
 * @throws `RangeError`
 * - `values must be a non-empty array`: `values` is an empty array.
 * - `values[i] must be a finite number`: the element at index `i` is `NaN`, `Infinity` or `-Infinity`, and no element before it is invalid.
 *
 * @example
 * ```ts
 * import { meanDecimal } from "@thainanluiz/tssuper/math";
 *
 * console.log(meanDecimal([7.1, 8.2])); // => 7.65
 * console.log(meanDecimal([0.1, 0.2, 0.4])); // => 0.23333333333333334
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/math/meanDecimal | examples/math/meanDecimal/}, from the basic use to the advanced ones
 *
 * @since 0.3.0
 */
export function meanDecimal(values: readonly number[]): number {
  // Validate that values is an array of finite numbers (a TypeError if it is
  // not an array), then that it is not empty. An empty array has no elements
  // to check, so this is the order of the conventions: the type, the value,
  // then the elements.
  checkValues(values, "values must be a non-empty array");
  if (values.length === 0) {
    throw new RangeError("values must be a non-empty array");
  }

  // The exact decimal sum, divided by the length as a fraction, rounded once
  const [numerator, denominator] = decimalSum(values);
  return roundQuotient(numerator, denominator * BigInt(values.length));
}
