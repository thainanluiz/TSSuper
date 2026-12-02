import { checkValues } from "../utils/checkValues";
import { exactSum } from "../utils/exactSum";

/**
 * Add an array of numbers: the exact sum, rounded once to the nearest number.
 *
 * @deprecated `sum` keeps working, but it adds the binary values of the
 * numbers exactly, as `Math.sumPrecise` does, and that surprises with values
 * typed by people: `sum([0.1, 0.2])` is `0.30000000000000004`, and
 * `sum([19.99, 5.01, 0.1])` is `25.099999999999998`, where adding them one by
 * one gives `25.1`. Version 0.3.0 replaces it with `sumDecimal`, which adds the
 * decimal values as JavaScript prints them, and `sumBinary`, which keeps what
 * `sum` does today, and removes `sum`. Until then, keep amounts of money in
 * integer cents, or round the total with {@link round}.
 *
 * @remarks
 * **One rounding.** Adding the numbers one by one, as `reduce` does, rounds
 * after each step, and the errors add up. `sum` keeps the running sum exact
 * and rounds only the final result (to the nearest number, ties to even), so
 * `[1e16, 1, -1e16]` gives `1` where adding in order gives `0`. The order of
 * the values doesn't change the result.
 *
 * This is the result of the standard `Math.sumPrecise`, which not every
 * runtime has yet, with one difference: `sum` never returns `-0`, so `sum([])`
 * and `sum([-0, -0])` return `0`, where `Math.sumPrecise` returns `-0`.
 *
 * **Overflow.** A partial sum too large for a number doesn't change the
 * result: `sum([1e308, 1e308, -1e308])` returns `1e308`, where adding in order
 * gives `Infinity`. Only when the exact sum itself rounds above
 * `Number.MAX_VALUE` is the result `Infinity`, or `-Infinity` below
 * `-Number.MAX_VALUE`: `sum([Number.MAX_VALUE, Number.MAX_VALUE])` returns
 * `Infinity`. It never throws for this.
 *
 * **Input.** Only arrays are accepted: typed arrays, sets and other iterables
 * throw a `TypeError` without being read, so spread them into an array first,
 * as in `sum([...set])`. Every element must be a finite number; a hole of a
 * sparse array counts as `undefined`. The array is not changed, and there is
 * no limit on its length: it is read in a loop, without spreading it into a
 * call. Keeping the sum exact takes several times as long as a plain
 * `reduce`, more when the magnitudes of the numbers are far apart.
 *
 * Invalid input throws a `TypeError` for a value of the wrong type and a
 * `RangeError` for a value of the right type that is not allowed.
 *
 * @param values - The numbers to add, an array of finite numbers.
 *
 * @returns The sum, `0` for an empty array. It is never `-0`.
 *
 * @throws `TypeError`
 * - `values must be an array`: `values` is not an array, for example missing, `null`, a typed array, a `Set` or an object with a `length`.
 * - `values[i] must be a finite number`: the element at index `i` is not a number, for example `"1"`, `null`, `undefined` or a hole of a sparse array. `i` is the index of the first invalid element.
 *
 * @throws `RangeError`
 * - `values[i] must be a finite number`: the element at index `i` is `NaN`, `Infinity` or `-Infinity`, and no element before it is invalid.
 *
 * @example
 * ```ts
 * import { sum } from "@thainanluiz/tssuper/math";
 *
 * console.log(sum([1e16, 1, -1e16])); // => 1
 * console.log(sum([0.1, 0.2])); // => 0.30000000000000004
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/math/sum | examples/math/sum/}, from the basic use to the advanced ones
 *
 * @since 0.2.1
 */
export function sum(values: readonly number[]): number {
  // Validate that values is an array of finite numbers, before reading any
  // of them for the sum
  checkValues(values, "values must be an array");

  // The exact sum, rounded once; it is never -0, so it needs no normalizing
  return exactSum(values);
}
