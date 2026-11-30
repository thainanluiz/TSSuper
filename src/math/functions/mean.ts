import { checkValues } from "../utils/checkValues";
import { exactMean } from "../utils/exactMean";

/**
 * The arithmetic mean of an array of numbers: the exact mean, rounded once to
 * the nearest number.
 *
 * @remarks
 * **One rounding.** Adding the numbers one by one and dividing by the length
 * rounds at every step: `[0.1, 0.2, 0.3]` gives `0.20000000000000004`, and
 * dividing the exact {@link sum} still rounds twice and gives
 * `0.19999999999999998`. `mean` returns the exact mean rounded once (to the
 * nearest number, ties to even), so it returns `0.2`, and the mean of any
 * number of copies of a value is that value. The order of the values doesn't
 * change the result.
 *
 * **Always finite.** The mean of finite numbers is finite, even when their sum
 * is too large for a number: `mean([Number.MAX_VALUE, Number.MAX_VALUE])`
 * returns `Number.MAX_VALUE`.
 *
 * **Input.** It accepts the same input as {@link sum}, except an empty array,
 * which has no mean: only an array whose elements are all finite numbers.
 * Typed arrays, sets and other iterables throw a `TypeError` without being
 * read, so spread them into an array first, as in `mean([...set])`. A hole of
 * a sparse array counts as `undefined`. The array is not changed. Keeping the
 * mean exact takes about as long as {@link sum}, several times as long as a
 * plain `reduce`, and a few times longer than that when the values add up
 * beyond `Number.MAX_VALUE`.
 *
 * The result is never `-0`: `mean([-0])` and `mean([-0, 0])` return `0`.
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
 * import { math } from "@thainanluiz/tssuper";
 *
 * math.mean([4, 5, 3, 5, 4]); // 4.2
 * math.mean([0.1, 0.2, 0.3]); // 0.2, where reduce and dividing give 0.20000000000000004
 * math.mean([Number.MAX_VALUE, Number.MAX_VALUE]); // Number.MAX_VALUE
 *
 * try {
 *   math.mean([]);
 * } catch (error) {
 *   console.log(error instanceof RangeError); // true
 *   console.log((error as Error).message); // values must be a non-empty array
 * }
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/examples/math/mean.ts | examples/math/mean.ts}
 *
 * @since 0.2.1
 */
export function mean(values: readonly number[]): number {
  // Validate that values is an array of finite numbers (a TypeError if it is
  // not an array), then that it is not empty. An empty array has no elements
  // to check, so this is the order of the conventions: the type, the value,
  // then the elements.
  checkValues(values, "values must be a non-empty array");
  if (values.length === 0) {
    throw new RangeError("values must be a non-empty array");
  }

  return exactMean(values);
}
