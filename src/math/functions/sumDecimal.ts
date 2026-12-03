import { checkValues } from "../utils/checkValues";
import { decimalSum } from "../utils/decimalSum";
import { roundQuotient } from "../utils/roundQuotient";

/**
 * Add an array of numbers by their decimal values, as JavaScript prints them:
 * the exact sum, rounded once to the nearest number.
 *
 * @remarks
 * **Decimal values.** JavaScript stores numbers in binary, and most decimal
 * fractions have no exact binary value: `0.1` is stored as
 * `0.1000000000000000055…`. `sumDecimal` reads each number by its decimal
 * value instead, as `String(number)` prints it and as {@link round} reads it,
 * so `sumDecimal([0.1, 0.2])` is `0.3` and `sumDecimal([19.99, 5.01, 0.1])` is
 * `25.1`, where {@link sumBinary} gives `0.30000000000000004` and
 * `25.099999999999998`. Use it for values that people type, read or copy in
 * decimal, such as prices, grades and measurements; see
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary | Choosing between decimal and binary}.
 * A number that is already off when it arrives stays off: `1.1 * 3` prints as
 * `3.3000000000000003`, and that is the value added.
 *
 * **One rounding.** The decimal sum is kept exact, however many values there
 * are and however far apart their sizes, and only the result is rounded to
 * the nearest number (ties to even). The order of the values doesn't change
 * the result. It is never `-0`: `sumDecimal([])` and `sumDecimal([-0, -0])`
 * return `0`.
 *
 * **Overflow.** A partial sum too large for a number doesn't change the
 * result: `sumDecimal([1e308, 1e308, -1e308])` returns `1e308`. Only when the
 * exact sum itself rounds above `Number.MAX_VALUE` is the result `Infinity`,
 * or `-Infinity` below `-Number.MAX_VALUE`:
 * `sumDecimal([Number.MAX_VALUE, Number.MAX_VALUE])` returns `Infinity`. It
 * never throws for this. The decimal value of `Number.MAX_VALUE`,
 * `1.7976931348623157e308`, is a little below its binary value, so
 * `sumDecimal([Number.MAX_VALUE, 1e292])` returns `Number.MAX_VALUE` where
 * `sumBinary` returns `Infinity`.
 *
 * **Input.** Only arrays are accepted: typed arrays, sets and other iterables
 * throw a `TypeError` without being read, so spread them into an array first,
 * as in `sumDecimal([...set])`. Every element must be a finite number; a hole
 * of a sparse array counts as `undefined`. The values are checked before any
 * of them is read for the sum. The array is not changed, and there is no limit
 * on its length: it is read in a loop, without spreading it into a call.
 *
 * **Speed.** Safe integers are added as they are, but reading the decimal
 * value of a number with a fractional part takes `String(number)`, so for
 * such numbers `sumDecimal` takes several times as long as {@link sumBinary}.
 * The memory it uses doesn't grow with the length of the array.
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
 * import { sumDecimal } from "@thainanluiz/tssuper/math";
 *
 * console.log(sumDecimal([0.1, 0.2])); // => 0.3
 * console.log(sumDecimal([19.99, 5.01, 0.1])); // => 25.1
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/math/sumDecimal | examples/math/sumDecimal/}, from the basic use to the advanced ones
 *
 * @since 0.3.0
 */
export function sumDecimal(values: readonly number[]): number {
  // Validate that values is an array of finite numbers, before reading any
  // of them for the sum
  checkValues(values, "values must be an array");

  // The exact decimal sum as a fraction, rounded once
  const [numerator, denominator] = decimalSum(values);
  return roundQuotient(numerator, denominator);
}
