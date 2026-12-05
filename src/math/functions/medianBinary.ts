import { checkValues } from "../utils/checkValues";
import { middleValues } from "../utils/middleValues";

/**
 * The median of an array of numbers by their binary values: the middle value
 * in numeric order or, for an even length, the exact midpoint of the two
 * middle values, rounded once.
 *
 * @remarks
 * **Binary values.** With an odd length, the median is one of the values,
 * unchanged, except that `-0` becomes `0`. With an even length,
 * `medianBinary` returns the exact midpoint of the two values in the middle
 * as JavaScript stores them, in binary, where most decimal fractions have no
 * exact value (`0.1` is stored as `0.1000000000000000055…`). So with values
 * typed in decimal it keeps those tiny errors: `medianBinary([0.1, 0.2])` is
 * `0.15000000000000002`. Use it for values that come from calculations, such
 * as measured times or scientific data, and {@link medianDecimal} for values
 * typed in decimal; see
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary | Choosing between decimal and binary}.
 *
 * **Sorted by value, on a copy.** The values are copied and sorted
 * numerically, so the array passed in is not changed. This avoids two
 * pitfalls of `sort()`: it changes the array, and without a comparator it
 * sorts numbers as text, so `[10, 9, 1, 2].sort()` gives `[1, 10, 2, 9]`.
 *
 * **Even length.** The median is the midpoint of the two middle values,
 * rounded once to the nearest number (ties to even). It never overflows:
 * `medianBinary([Number.MAX_VALUE, Number.MAX_VALUE])` returns
 * `Number.MAX_VALUE`.
 *
 * **Input.** It accepts the same input as {@link sumBinary}, except an empty
 * array, which has no median: only an array whose elements are all finite
 * numbers. Typed arrays, sets and other iterables throw a `TypeError` without
 * being read, so spread them into an array first, as in
 * `medianBinary([...set])`. A hole of a sparse array counts as `undefined`.
 * The values are checked before they are copied, so a value that is not a
 * number is never converted. The copy takes 8 bytes per value, and sorting it
 * takes time proportional to `n log n`.
 *
 * The result is never `-0`: `medianBinary([-0])` and `medianBinary([-0, 0])`
 * return `0`.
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
 * import { medianBinary } from "@thainanluiz/tssuper/math";
 *
 * console.log(medianBinary([3, 1, 2])); // => 2
 * console.log(medianBinary([10, 9, 1, 2])); // => 5.5
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/math/medianBinary | examples/math/medianBinary/}, from the basic use to the advanced ones
 *
 * @since 0.3.0
 */
export function medianBinary(values: readonly number[]): number {
  // Validate that values is an array of finite numbers (a TypeError if it is
  // not an array), then that it is not empty, before copying anything
  checkValues(values, "values must be a non-empty array");
  if (values.length === 0) {
    throw new RangeError("values must be a non-empty array");
  }

  const [below, above] = middleValues(values);

  // (a + b) / 2 rounds once, and gives a itself when both are the same value
  // (an odd length): doubling and halving are exact. When a + b overflows,
  // both are huge and of the same sign, so halving each is exact and
  // a / 2 + b / 2 rounds once too.
  let result = (below + above) / 2;
  if (!Number.isFinite(result)) result = below / 2 + above / 2;

  return result === 0 ? 0 : result;
}
