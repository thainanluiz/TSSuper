import { PROPS_MESSAGE, isProps } from "../../utils/isProps";
import type { RandomIntProps } from "../types/randomIntProps";
import { randomIndex } from "../utils/randomIndex";

const DEFAULT_MIN = 0;
const DEFAULT_MAX = 10;
// Number.MAX_SAFE_INTEGER, written out. Bundlers drop an unused top-level
// constant only when it is a plain literal: one built from a property read or
// a template stays in the bundle of an app that imports only another function
// of this module.
const MAX_SAFE = 9007199254740991;
const SAFE_RANGE = "between -9007199254740991 and 9007199254740991";

/**
 * Generate a random integer between `min` and `max`, both inclusive.
 *
 * @remarks
 * An omitted bound (absent or `undefined`) takes its default: 0 for `min`, 10
 * for `max`. Both bounds must be safe integers, and `max - min` must be at
 * most 9007199254740991. When an error compares `min` and `max` and one of
 * them was omitted, its message ends with ` (max defaults to 10)` or
 * ` (min defaults to 0)`.
 *
 * A range of up to 2^32 values uses one `Math.random()` call (any bias is
 * below one in a million); a wider range uses at least two calls, and every
 * integer in it is equally likely. Because the result comes from
 * `Math.random()`, it is not suitable for passwords, tokens, keys or other
 * security-sensitive values; use `crypto.getRandomValues()` for those.
 *
 * Invalid input throws a `TypeError` for a value of the wrong type and a
 * `RangeError` for a value of the right type that is not allowed.
 *
 * @param props - The bounds, `{ min = 0, max = 10 }`. Optional.
 *
 * @returns A random integer from `min` to `max`.
 *
 * @throws `TypeError`
 * - `props must be an object if defined`: `props` is `null`, a primitive, an array or a function.
 * - `min must be a safe integer (between -9007199254740991 and 9007199254740991)`: `min` is not a number.
 * - `max must be a safe integer (between -9007199254740991 and 9007199254740991)`: `max` is not a number.
 *
 * @throws `RangeError`
 * - `min must be a safe integer (between -9007199254740991 and 9007199254740991)`: `min` is a number but not a safe integer.
 * - `max must be a safe integer (between -9007199254740991 and 9007199254740991)`: `max` is a number but not a safe integer.
 * - `min must be less than or equal to max`: `min` is greater than `max`.
 * - `max - min must be at most 9007199254740991`: the range is too wide.
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/examples/math/randomInt.ts | examples/math/randomInt.ts}
 *
 * @since 0.0.1
 */
export function randomInt(props: RandomIntProps = {}): number {
  // Validate props before reading it: destructuring null would throw the
  // engine's own TypeError, whose text differs between engines
  if (!isProps(props)) {
    throw new TypeError(`${PROPS_MESSAGE} if defined`);
  }

  // An omitted bound (absent or undefined) takes its default
  const { min: givenMin, max: givenMax } = props;
  const min = givenMin === undefined ? DEFAULT_MIN : givenMin;
  const max = givenMax === undefined ? DEFAULT_MAX : givenMax;

  // Each bound must be a safe integer: a value of the wrong type is a
  // TypeError, a number that is not a safe integer is a RangeError
  if (!Number.isSafeInteger(min)) {
    const message = `min must be a safe integer (${SAFE_RANGE})`;
    throw typeof min === "number"
      ? new RangeError(message)
      : new TypeError(message);
  }

  if (!Number.isSafeInteger(max)) {
    const message = `max must be a safe integer (${SAFE_RANGE})`;
    throw typeof max === "number"
      ? new RangeError(message)
      : new TypeError(message);
  }

  // An error about the relation between the bounds explains the default of
  // an omitted one (both omitted always pass)
  const defaultNote =
    givenMax === undefined
      ? ` (max defaults to ${DEFAULT_MAX})`
      : givenMin === undefined
        ? ` (min defaults to ${DEFAULT_MIN})`
        : "";

  if (min > max) {
    throw new RangeError(`min must be less than or equal to max${defaultNote}`);
  }

  // With safe bounds, the true difference is an integer up to about 2^54, and
  // any value above MAX_SAFE rounds to at least 2^53, so this check is exact
  if (max - min > MAX_SAFE) {
    throw new RangeError(`max - min must be at most ${MAX_SAFE}${defaultNote}`);
  }

  // max - min + 1 is at most 2^53, so it is exact, and so is the sum: the
  // result is a safe integer. Adding min to a +0 offset never gives -0.
  return min + randomIndex(max - min + 1);
}
