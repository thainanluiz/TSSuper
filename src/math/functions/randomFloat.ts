import { PROPS_MESSAGE, isProps } from "../../utils/isProps";
import type { RandomFloatProps } from "../types/randomFloatProps";

const DEFAULT_MIN = 0;
const DEFAULT_MAX = 1;
// Most Math.random calls before giving up on a result below max
const MAX_ATTEMPTS = 64;

/**
 * Generate a random number from `min` (inclusive) up to `max` (exclusive).
 *
 * @remarks
 * An omitted bound (absent or `undefined`) takes its default: 0 for `min`, 1
 * for `max`, so `randomFloat()` gives a number in the same range as
 * `Math.random()`. Both bounds must be finite numbers. When an error compares
 * `min` and `max` and one of them was omitted, its message ends with
 * ` (max defaults to 1)` or ` (min defaults to 0)`.
 *
 * **Not for security.** The result comes from `Math.random()`, so it is not
 * suitable for passwords, tokens, keys or other security-sensitive values. See
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-a-random-function | Choosing a random function}.
 *
 * **Distribution.** The result is `min + u * (max - min)`, rounded to the
 * nearest number, with `u` from one `Math.random()` call.
 * - Rounding can give exactly `max` when `u` is close to 1. `randomFloat`
 *   then calls `Math.random()` again, up to 64 calls in all, so the result is
 *   always below `max`. If `Math.random` is replaced by a function that keeps
 *   giving `max`, it returns `min` after the 64th call.
 * - When the range is so narrow that only a few numbers fit in it, they are
 *   not equally likely: `min` comes up about half as often as each of the
 *   others. For example, `{ min: 1e15, max: 1e15 + 1 }` has 8 possible
 *   results.
 * - A range wider than the largest number, such as from `-Number.MAX_VALUE`
 *   to `Number.MAX_VALUE`, works: the result is computed from half of each
 *   bound, which is exact for numbers that large.
 *
 * `min` equal to `max` returns `min`. It still calls `Math.random()` once, so
 * a mocked sequence stays aligned. `-0` is accepted as a bound, and the result
 * is never `-0`.
 *
 * Invalid input throws a `TypeError` for a value of the wrong type and a
 * `RangeError` for a value of the right type that is not allowed.
 *
 * @param props - The bounds, `{ min, max }`. Optional: `randomFloat()` is the same as `randomFloat({})`.
 *
 * @returns A random number from `min` up to, but not including, `max`, or
 * `min` when `min` equals `max`.
 *
 * @throws `TypeError`
 * - `props must be an object if defined`: `props` is given but is `null`, a primitive, an array or a function.
 * - `min must be a finite number`: `min` is not a number, for example `"1"` or `null`.
 * - `max must be a finite number`: `max` is not a number.
 *
 * @throws `RangeError`
 * - `min must be a finite number`: `min` is `NaN`, `Infinity` or `-Infinity`.
 * - `max must be a finite number`: `max` is `NaN`, `Infinity` or `-Infinity`.
 * - `min must be less than or equal to max`: `min` is greater than `max`, both given.
 * - `min must be less than or equal to max (max defaults to 1)`: `max` is omitted and `min` is greater than 1.
 * - `min must be less than or equal to max (min defaults to 0)`: `min` is omitted and `max` is negative.
 *
 * @example
 * ```ts
 * import { math } from "@thainanluiz/tssuper";
 *
 * math.randomFloat(); // a number from 0 up to, but not including, 1
 * math.randomFloat({ min: 18, max: 26 }); // from 18 up to, but not including, 26
 * math.randomFloat({ min: -1 }); // from -1 up to 1, because max defaults to 1
 *
 * try {
 *   math.randomFloat({ min: 5 });
 * } catch (error) {
 *   console.log(error instanceof RangeError); // true
 *   console.log((error as Error).message); // min must be less than or equal to max (max defaults to 1)
 * }
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/examples/math/randomFloat.ts | examples/math/randomFloat.ts}
 *
 * @since 0.2.1
 */
export function randomFloat(props: RandomFloatProps = {}): number {
  // Validate props before reading it: destructuring null would throw the
  // engine's own TypeError, whose text differs between engines
  if (!isProps(props)) {
    throw new TypeError(`${PROPS_MESSAGE} if defined`);
  }

  // An omitted bound (absent or undefined) takes its default
  const { min: givenMin, max: givenMax } = props;
  const min = givenMin === undefined ? DEFAULT_MIN : givenMin;
  const max = givenMax === undefined ? DEFAULT_MAX : givenMax;

  // Each bound must be a finite number: a value of the wrong type is a
  // TypeError, NaN or an infinity a RangeError (Number.isFinite doesn't convert)
  if (!Number.isFinite(min)) {
    const message = "min must be a finite number";
    throw typeof min === "number"
      ? new RangeError(message)
      : new TypeError(message);
  }

  if (!Number.isFinite(max)) {
    const message = "max must be a finite number";
    throw typeof max === "number"
      ? new RangeError(message)
      : new TypeError(message);
  }

  // An error about the relation between the bounds explains the default of
  // an omitted one (both omitted always pass)
  if (min > max) {
    const defaultNote =
      givenMax === undefined
        ? ` (max defaults to ${DEFAULT_MAX})`
        : givenMin === undefined
          ? ` (min defaults to ${DEFAULT_MIN})`
          : "";
    throw new RangeError(`min must be less than or equal to max${defaultNote}`);
  }

  // An empty range returns its bound, normalizing -0. It still calls
  // Math.random once, so a mocked sequence stays aligned.
  if (min === max) {
    Math.random();
    return min === 0 ? 0 : min;
  }

  // max - min overflows only when both bounds are above 2^970 in absolute
  // value, where halving them is exact: the result is then computed at half
  // scale and doubled, which is also exact
  const width = max - min;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const u = Math.random();
    const result =
      width === Infinity ? 2 * (min / 2 + u * (max / 2 - min / 2)) : min + u * width;
    // Rounding gives max when u is close to 1: draw again. The width is
    // positive here, so adding u * width to -0 gives +0, never -0.
    if (result < max) return result;
  }

  // Without a return, all 64 draws gave max, which a working Math.random
  // practically never does: min is in range (and -0 becomes 0)
  return min === 0 ? 0 : min;
}
