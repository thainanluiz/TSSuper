import { checkValues } from "../utils/checkValues";
import { decimalSum } from "../utils/decimalSum";
import { middleValues } from "../utils/middleValues";
import { roundQuotient } from "../utils/roundQuotient";

/**
 * The median of an array of numbers by their decimal values, as JavaScript
 * prints them: the middle value in numeric order or, for an even length, the
 * exact midpoint of the decimal values of the two middle values, rounded once.
 *
 * @remarks
 * **Decimal values.** With an odd length, the median is one of the values,
 * unchanged, except that `-0` becomes `0`, the same as {@link medianBinary}
 * gives. With an even length, `medianDecimal` takes the midpoint of the
 * decimal values of the two in the middle, as `String(number)` prints them
 * and as {@link round} reads them, not of the values JavaScript stores in
 * binary, where most decimal fractions have no exact value (`0.1` is stored
 * as `0.1000000000000000055…`). So
 * `medianDecimal([0.1, 0.2])` is `0.15`, where {@link medianBinary} gives
 * `0.15000000000000002`. Use it for values that people type, read or copy in
 * decimal, such as prices, grades and measurements; see
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary | Choosing between decimal and binary}.
 * A number that is already off when it arrives stays off: `1.1 * 3` prints as
 * `3.3000000000000003`, and that is the value used.
 *
 * **Sorted by value, on a copy.** The values are copied and sorted
 * numerically, so the array passed in is not changed. This avoids two
 * pitfalls of `sort()`: it changes the array, and without a comparator it
 * sorts numbers as text, so `[10, 9, 1, 2].sort()` gives `[1, 10, 2, 9]`.
 *
 * **Even length.** The median is the exact midpoint of the decimal values of
 * the two middle values, rounded once to the nearest number (ties to even);
 * when the two are the same number, it is that number. It never overflows:
 * `medianDecimal([Number.MAX_VALUE, Number.MAX_VALUE])` returns
 * `Number.MAX_VALUE`.
 *
 * **Input.** It accepts the same input as {@link sumDecimal}, except an empty
 * array, which has no median: only an array whose elements are all finite
 * numbers. Typed arrays, sets and other iterables throw a `TypeError` without
 * being read, so spread them into an array first, as in
 * `medianDecimal([...set])`. A hole of a sparse array counts as `undefined`.
 * The values are checked before they are copied, so a value that is not a
 * number is never converted. The copy takes 8 bytes per value, and sorting it
 * takes time proportional to `n log n`.
 *
 * The result is never `-0`: `medianDecimal([-0])` and
 * `medianDecimal([-0, 0])` return `0`.
 *
 * Invalid input throws a `TypeError` for a value of the wrong type and a
 * `RangeError` for a value of the right type that is not allowed.
 *
 * @param values - The numbers, a non-empty array of finite numbers. It is not changed.
 *
 * @returns The median. It is never `-0`.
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
 * import { medianDecimal } from "@thainanluiz/tssuper/math";
 *
 * console.log(medianDecimal([3, 1, 2])); // => 2
 * console.log(medianDecimal([4.2, 1.5, 9.9, 2.1])); // => 3.15
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/math/medianDecimal | examples/math/medianDecimal/}, from the basic use to the advanced ones
 *
 * @since 0.3.0
 */
export function medianDecimal(values: readonly number[]): number {
  // Validate that values is an array of finite numbers (a TypeError if it is
  // not an array), then that it is not empty, before copying anything
  checkValues(values, "values must be a non-empty array");
  if (values.length === 0) {
    throw new RangeError("values must be a non-empty array");
  }

  // The middle value of an odd length, or two middle values that are the same
  // number: that number, never -0
  const [below, above] = middleValues(values);
  if (below === above) return below === 0 ? 0 : below;

  // The exact midpoint of the decimal values of the two, rounded once
  const [numerator, denominator] = decimalSum([below, above]);
  return roundQuotient(numerator, denominator * 2n);
}
