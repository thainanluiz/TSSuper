import { checkValues } from "../utils/checkValues";

/**
 * The median of an array of numbers: the middle value in numeric order or,
 * for an even length, the exact midpoint of the two middle values, rounded
 * once.
 *
 * @deprecated `median` keeps working, but with an even number of values it
 * returns the exact midpoint of the two binary values in the middle, and that
 * surprises with values typed by people: `median([0.1, 0.2])` is
 * `0.15000000000000002`. With an odd number of values, it returns one of them,
 * unchanged. Version 0.3.0 replaces it with a new function and removes
 * `median`. Until then, keep amounts of money in integer cents, or round the
 * median with {@link round}.
 *
 * @remarks
 * **Sorted by value, on a copy.** The values are copied and sorted
 * numerically, so the array passed in is not changed. This avoids two
 * pitfalls of `sort()`: it changes the array, and without a comparator it
 * sorts numbers as text, so `[10, 9, 1, 2].sort()` gives `[1, 10, 2, 9]`.
 *
 * **Even length.** The median is the midpoint of the two middle values,
 * rounded once to the nearest number (ties to even). It never overflows:
 * `median([Number.MAX_VALUE, Number.MAX_VALUE])` returns `Number.MAX_VALUE`.
 *
 * **Input.** It accepts the same input as {@link sum}, except an empty array,
 * which has no median: only an array whose elements are all finite numbers.
 * Typed arrays, sets and other iterables throw a `TypeError` without being
 * read, so spread them into an array first, as in `median([...set])`. A hole
 * of a sparse array counts as `undefined`. The values are checked before they
 * are copied, so a value that is not a number is never converted. The copy
 * takes 8 bytes per value, and sorting it takes time proportional to
 * `n log n`.
 *
 * The result is never `-0`: `median([-0])` and `median([-0, 0])` return `0`.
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
 * import { median } from "@thainanluiz/tssuper/math";
 *
 * console.log(median([3, 1, 2])); // => 2
 * console.log(median([10, 9, 1, 2])); // => 5.5
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/math/median | examples/math/median/}, from the basic use to the advanced ones
 *
 * @since 0.2.1
 */
export function median(values: readonly number[]): number {
  // Validate that values is an array of finite numbers (a TypeError if it is
  // not an array), then that it is not empty, before copying anything
  checkValues(values, "values must be a non-empty array");
  if (values.length === 0) {
    throw new RangeError("values must be a non-empty array");
  }

  // A Float64Array copy sorts numerically (-0 before 0) and leaves the input
  // unchanged
  const sorted = Float64Array.from(values).sort();
  const middle = Math.floor(sorted.length / 2);
  let result = sorted[middle]!;

  if (sorted.length % 2 === 0) {
    const below = sorted[middle - 1]!;
    // (a + b) / 2 rounds once. When a + b overflows, both are huge and of the
    // same sign, so halving each is exact and a / 2 + b / 2 rounds once too.
    result = (below + result) / 2;
    if (!Number.isFinite(result)) result = below / 2 + sorted[middle]! / 2;
  }

  return result === 0 ? 0 : result;
}
