import type { RandomIntProps } from "../types/randomIntProps";
import { intRange } from "../utils/intRange";
import { randomIndex } from "../utils/randomIndex";

/**
 * Generate a random integer between `min` and `max`, both inclusive.
 *
 * @remarks
 * An omitted bound (absent or `undefined`) takes its default: 0 for `min`, 10
 * for `max`, so `randomInt()` is the same as `randomInt({})`. Both bounds must
 * be safe integers, and `max - min` must be at most 9007199254740991. When an
 * error compares `min` and `max` and one of them was omitted, its message ends
 * with ` (max defaults to 10)` or ` (min defaults to 0)`.
 *
 * **Not for security.** The result comes from `Math.random()`, which is not
 * designed to be unpredictable, so it is not suitable for values that must be
 * hard to predict. Use {@link secureRandomInt} for those. See
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-a-random-function | Choosing a random function}.
 *
 * **Distribution.** A range of up to 2^32 (4294967296) values uses one
 * `Math.random()` call per result, with a bias below one in a million. A wider
 * range uses at least two calls and rejection sampling, so every integer in it
 * is equally likely. If `Math.random` is replaced by a function that always
 * returns the same value, a wide range still returns an integer in range after
 * at most 64 draws (128 calls).
 *
 * `min` equal to `max` returns that value. It still calls `Math.random()` once,
 * so a mocked sequence stays aligned. `-0` is accepted as a bound, and the
 * result is never `-0`.
 *
 * Invalid input throws a `TypeError` for a value of the wrong type and a
 * `RangeError` for a value of the right type that is not allowed.
 *
 * @param props - The bounds, `{ min, max }`. Optional: `randomInt()` is the same as `randomInt({})`.
 *
 * @returns A random integer from `min` to `max`.
 *
 * @throws `TypeError`
 * - `props must be an object if defined`: `props` is given but is `null`, a primitive, an array or a function.
 * - `min must be a safe integer (between -9007199254740991 and 9007199254740991)`: `min` is not a number, for example `"1"` or `null`.
 * - `max must be a safe integer (between -9007199254740991 and 9007199254740991)`: `max` is not a number.
 *
 * @throws `RangeError`
 * - `min must be a safe integer (between -9007199254740991 and 9007199254740991)`: `min` is a number but not a safe integer, such as `NaN`, `Infinity`, `2.5` or `2 ** 53`.
 * - `max must be a safe integer (between -9007199254740991 and 9007199254740991)`: `max` is a number but not a safe integer.
 * - `min must be less than or equal to max`: `min` is greater than `max`, both given.
 * - `min must be less than or equal to max (max defaults to 10)`: `max` is omitted and `min` is greater than 10.
 * - `min must be less than or equal to max (min defaults to 0)`: `min` is omitted and `max` is negative.
 * - `max - min must be at most 9007199254740991`: the range is too wide, both bounds given, for example `{ min: -1, max: Number.MAX_SAFE_INTEGER }`.
 * - `max - min must be at most 9007199254740991 (max defaults to 10)`: `max` is omitted and `min` is below -9007199254740981.
 *
 * @example
 * ```ts
 * import { math } from "@thainanluiz/tssuper";
 *
 * math.randomInt(); // an integer from 0 to 10
 * math.randomInt({ min: 1, max: 6 }); // a die roll, from 1 to 6
 * math.randomInt({ min: -5 }); // from -5 to 10, because max defaults to 10
 *
 * try {
 *   math.randomInt({ min: 15 });
 * } catch (error) {
 *   console.log(error instanceof RangeError); // true
 *   console.log((error as Error).message); // min must be less than or equal to max (max defaults to 10)
 * }
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/examples/math/randomInt.ts | examples/math/randomInt.ts}
 *
 * @since 0.0.1
 */
export function randomInt(props: RandomIntProps = {}): number {
  // Validate the props and apply the defaults, as secureRandomInt does
  const { min, max } = intRange(props);

  // max - min + 1 is at most 2^53, so it is exact, and so is the sum: the
  // result is a safe integer. Adding min to a +0 offset never gives -0.
  return min + randomIndex(max - min + 1);
}
