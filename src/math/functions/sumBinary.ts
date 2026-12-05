import { checkValues } from "../utils/checkValues";
import { exactSum } from "../utils/exactSum";

/**
 * Add an array of numbers by their binary values: the exact sum, rounded once
 * to the nearest number.
 *
 * @remarks
 * **Binary values.** JavaScript stores numbers in binary, and most decimal
 * fractions have no exact binary value: `0.1` is stored as
 * `0.1000000000000000055…`. `sumBinary` adds the stored values exactly, so
 * with values typed in decimal it keeps those tiny errors:
 * `sumBinary([0.1, 0.2])` is `0.30000000000000004`. Use it for values that
 * come from calculations, such as scientific or statistical data, and
 * {@link sumDecimal} for values typed in decimal; see
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary | Choosing between decimal and binary}.
 *
 * **One rounding.** Adding the numbers one by one, as `reduce` does, rounds
 * after each step, and the errors add up. `sumBinary` keeps the running sum
 * exact and rounds only the final result (to the nearest number, ties to
 * even), so `[1e16, 1, -1e16]` gives `1` where adding in order gives `0`, and
 * six copies of `1 / 6` give `1` where adding in order gives
 * `0.9999999999999999`. The order of the values doesn't change the result.
 *
 * This is the result of the standard `Math.sumPrecise`, which not every
 * runtime has yet, with one difference: `sumBinary` never returns `-0`, so
 * `sumBinary([])` and `sumBinary([-0, -0])` return `0`, where
 * `Math.sumPrecise` returns `-0`.
 *
 * **Overflow.** A partial sum too large for a number doesn't change the
 * result: `sumBinary([1e308, 1e308, -1e308])` returns `1e308`, where adding in
 * order gives `Infinity`. Only when the exact sum itself rounds above
 * `Number.MAX_VALUE` is the result `Infinity`, or `-Infinity` below
 * `-Number.MAX_VALUE`: `sumBinary([Number.MAX_VALUE, Number.MAX_VALUE])`
 * returns `Infinity`. It never throws for this.
 *
 * **Input.** Only arrays are accepted: typed arrays, sets and other iterables
 * throw a `TypeError` without being read, so spread them into an array first,
 * as in `sumBinary([...set])`. Every element must be a finite number; a hole
 * of a sparse array counts as `undefined`. The values are checked before any
 * of them is read for the sum. The array is not changed, and there is no
 * limit on its length: it is read in a loop, without spreading it into a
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
 * import { sumBinary } from "@thainanluiz/tssuper/math";
 *
 * console.log(sumBinary([1e16, 1, -1e16])); // => 1
 * console.log(sumBinary([0.1, 0.2])); // => 0.30000000000000004
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/math/sumBinary | examples/math/sumBinary/}, from the basic use to the advanced ones
 *
 * @since 0.3.0
 */
export function sumBinary(values: readonly number[]): number {
  // Validate that values is an array of finite numbers, before reading any
  // of them for the sum
  checkValues(values, "values must be an array");

  // The exact sum, rounded once; it is never -0, so it needs no normalizing
  return exactSum(values);
}
