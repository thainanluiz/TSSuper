import { isProps } from "../../utils/isProps";
import type { ClampOptions } from "../types/clampOptions";

/**
 * Limit a number to the range from `min` to `max`, both inclusive.
 *
 * @remarks
 * `clamp` returns `min` if `value` is less than `min`, `max` if `value` is
 * greater than `max`, and `value` otherwise. Both bounds are optional: an
 * omitted `min` (absent or `undefined`) is `-Infinity` and an omitted `max` is
 * `Infinity`, so `clamp(value, { min: 0 })` only keeps the value from going
 * below 0, and `clamp(value)` returns `value`.
 *
 * Any number is accepted as the value or a bound, including `Infinity` and
 * `-Infinity`, except `NaN`: where `Math.min` and `Math.max` would return
 * `NaN`, `clamp` throws a `RangeError`. Values are not converted, so `"5"`
 * throws a `TypeError`. `min` equal to `max` is allowed, and the result is
 * then that bound.
 *
 * **Negative zero.** `-0` counts as less than `0`, as it does in `Math.min` and
 * `Math.max`: the result is `Math.min(Math.max(value, min), max)`.
 * - `clamp(-0, { min: 0 })` returns `0`, and `clamp(0, { max: -0 })` returns
 *   `-0`.
 * - `clamp(-0)` and `clamp(-0, { min: -1, max: 1 })` return `-0`: a value
 *   within the range is returned as it is.
 * - `{ min: 0, max: -0 }` doesn't throw, since `0` is not greater than `-0`,
 *   and the result is always `-0`.
 *
 * Invalid input throws a `TypeError` for a value of the wrong type and a
 * `RangeError` for a value of the right type that is not allowed.
 *
 * @param value - The number to limit, any number except `NaN`.
 * @param options - The bounds, `{ min, max }`. Optional: `clamp(value)` is the same as `clamp(value, {})`.
 *
 * @returns `min` if `value` is less than `min`, `max` if `value` is greater
 * than `max`, and `value` otherwise.
 *
 * @throws `TypeError`
 * - `value must be a number (not NaN)`: `value` is not a number, for example `"5"`, `null` or missing (`clamp()`).
 * - `options must be an object if defined`: `options` is defined but is `null`, a primitive, an array or a function.
 * - `min must be a number (not NaN)`: `min` is defined but is not a number, for example `"0"` or `null`.
 * - `max must be a number (not NaN)`: `max` is defined but is not a number.
 *
 * @throws `RangeError`
 * - `value must be a number (not NaN)`: `value` is `NaN`.
 * - `min must be a number (not NaN)`: `min` is `NaN`.
 * - `max must be a number (not NaN)`: `max` is `NaN`.
 * - `min must be less than or equal to max`: `min` is greater than `max`. This needs both bounds, since an omitted one is never on the wrong side.
 *
 * @example
 * ```ts
 * import { math } from "@thainanluiz/tssuper";
 *
 * math.clamp(150, { min: 0, max: 100 }); // 100
 * math.clamp(-20, { min: 0, max: 100 }); // 0
 * math.clamp(42, { min: 0, max: 100 }); // 42
 * math.clamp(-3, { min: 0 }); // 0, with no upper bound
 *
 * try {
 *   math.clamp(Number("loud"), { min: 0, max: 100 });
 * } catch (error) {
 *   console.log(error instanceof RangeError); // true
 *   console.log((error as Error).message); // value must be a number (not NaN)
 * }
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/examples/math/clamp.ts | examples/math/clamp.ts}
 *
 * @since 0.2.1
 */
export function clamp(value: number, options?: ClampOptions): number {
  // Validate that value is a number other than NaN: a value of the wrong type
  // is a TypeError, NaN a RangeError (value !== value only for NaN)
  if (typeof value !== "number" || value !== value) {
    const message = "value must be a number (not NaN)";
    throw typeof value === "number"
      ? new RangeError(message)
      : new TypeError(message);
  }

  // Validate that options is an object if defined (undefined means omitted)
  if (options !== undefined && !isProps(options)) {
    throw new TypeError("options must be an object if defined");
  }

  // An omitted bound (absent or undefined) doesn't limit that side
  const givenMin = options === undefined ? undefined : options.min;
  const givenMax = options === undefined ? undefined : options.max;
  const min = givenMin === undefined ? -Infinity : givenMin;
  const max = givenMax === undefined ? Infinity : givenMax;

  // Each bound must be a number other than NaN; infinities are allowed
  if (typeof min !== "number" || min !== min) {
    const message = "min must be a number (not NaN)";
    throw typeof min === "number"
      ? new RangeError(message)
      : new TypeError(message);
  }

  if (typeof max !== "number" || max !== max) {
    const message = "max must be a number (not NaN)";
    throw typeof max === "number"
      ? new RangeError(message)
      : new TypeError(message);
  }

  // The defaults can never be on the wrong side, so this needs both bounds
  if (min > max) {
    throw new RangeError("min must be less than or equal to max");
  }

  // Math.max and Math.min order -0 before 0, which this result follows
  return Math.min(Math.max(value, min), max);
}
