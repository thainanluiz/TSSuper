import type { SecureRandomIntProps } from "../types/secureRandomIntProps";
import { intRange } from "../utils/intRange";
import { secureRandomIndex } from "../utils/secureRandomIndex";

/**
 * Generate a random integer between `min` and `max`, both inclusive, from
 * `crypto.getRandomValues()`.
 *
 * @remarks
 * The props, defaults, limits and error messages for invalid input are the
 * same as in {@link randomInt}: an omitted bound takes its default, 0 for
 * `min` and 10 for `max`, so `secureRandomInt()` is the same as
 * `secureRandomInt({})`.
 *
 * **Source.** Each result is drawn from `crypto.getRandomValues()`, the
 * runtime's cryptographically secure random number generator, instead of
 * `Math.random()`. Its randomness is as good as that generator: this function
 * adds none of its own. Use it where someone could gain by predicting the
 * result, such as drawing the winner of a raffle or picking a verification
 * code. A result has at most 53 bits of randomness, too few for a token, a
 * session ID or a key: for those, use `crypto.randomUUID()` or fill a byte
 * array with `crypto.getRandomValues()`. See
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-a-random-function | Choosing a random function}.
 *
 * **Distribution.** Every integer in the range is equally likely. A drawn value
 * that would favor some integers is discarded and drawn again (rejection
 * sampling), which happens less than half of the time.
 *
 * **Environment notes.**
 * - `crypto` is read from `globalThis` each time the function is called, so a
 *   polyfill installed after the import works. Node.js 22 and later, Deno, Bun
 *   and browsers, including pages served over HTTP and web workers, provide it.
 * - `min` equal to `max` returns that value, but still draws once, so a
 *   runtime without `crypto.getRandomValues()` always throws.
 * - `-0` is accepted as a bound, and the result is never `-0`.
 *
 * Invalid input throws a `TypeError` for a value of the wrong type and a
 * `RangeError` for a value of the right type that is not allowed, as in
 * {@link randomInt}. Errors from the runtime are a plain `Error`, thrown only
 * after the props are validated. An error thrown by `crypto.getRandomValues`
 * itself, such as from a broken polyfill, is passed on as it is.
 *
 * @param props - The bounds, `{ min, max }`. Optional: `secureRandomInt()` is the same as `secureRandomInt({})`.
 *
 * @returns A random integer from `min` to `max`.
 *
 * @throws `TypeError`
 * - `props must be an object if defined`: `props` is defined but is `null`, a primitive, an array or a function.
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
 * @throws `Error`
 * - `crypto.getRandomValues is not available in this runtime`: `globalThis.crypto` is not an object, or its `getRandomValues` is not a function.
 * - `crypto.getRandomValues did not return a usable value in 64 draws`: 64 values in a row were discarded, which only a broken or replaced generator does.
 *
 * @example
 * ```ts
 * import { secureRandomInt } from "@thainanluiz/tssuper/math";
 *
 * console.log(secureRandomInt({ min: 1, max: 250 })); // => 42 (1 to 250)
 *
 * // A 6-digit verification code
 * const code = String(secureRandomInt({ min: 0, max: 999_999 })).padStart(6, "0");
 * console.log(code); // => 048213 (000000 to 999999)
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/math/secureRandomInt | examples/math/secureRandomInt/}, from the basic use to the advanced ones
 *
 * @since 0.2.1
 */
export function secureRandomInt(props: SecureRandomIntProps = {}): number {
  // Validate the props and apply the defaults, as randomInt does. The runtime
  // is checked only after this, when secureRandomIndex reads crypto.
  const { min, max } = intRange(props);

  // max - min + 1 is at most 2^53, so it is exact, and so is the sum: the
  // result is a safe integer. Adding min to a +0 offset never gives -0.
  return min + secureRandomIndex(max - min + 1);
}
