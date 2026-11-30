import { isProps } from "../../utils/isProps";
import type { RoundOptions } from "../types/roundOptions";
import { MAX_DECIMAL_PLACES, roundDecimal } from "../utils/roundDecimal";

/**
 * Round a number to a number of decimal places. Halves are rounded away from
 * zero.
 *
 * @remarks
 * **Halves away from zero.** A number exactly halfway between two results is
 * rounded away from zero, also below zero: `round(2.5)` returns `3` and
 * `round(-2.5)` returns `-3`, where `Math.round(-2.5)` returns `-2`. Without
 * `decimalPlaces`, the number is rounded to an integer.
 *
 * **Rounding uses the decimal value.** The number is rounded as JavaScript
 * prints it (`String(value)`), not by its binary value, so `1.005` with 2
 * decimal places gives `1.01`, where `(1.005).toFixed(2)` gives `"1.00"`.
 * Other examples: `-1.005` gives `-1.01`, and `0.1 + 0.2` with 2 decimal
 * places gives `0.3`.
 *
 * - Integers are returned unchanged. This includes every number of `2 ** 53`
 *   or more in absolute value, such as `1e21`.
 * - Numbers in exponential notation work: `1.5e-7` with 7 decimal places gives
 *   `2e-7`, and `1e-7` with 2 decimal places gives `0`.
 * - The result is never `-0`: `round(-0.4)` and `round(-0)` return `0`.
 * - `NaN`, `Infinity` and `-Infinity` throw a `RangeError`, where `Math.round`
 *   returns them.
 *
 * `round` replaces `formatNumber` and rounds the same way:
 * `round(number, { decimalPlaces })` returns the same result as
 * `formatNumber({ number, decimalPlaces })` for every input `formatNumber`
 * accepts. Their error messages differ.
 *
 * Invalid input throws a `TypeError` for a value of the wrong type and a
 * `RangeError` for a value of the right type that is not allowed.
 *
 * @param value - The number to round, a finite number.
 * @param options - The options, `{ decimalPlaces }`. Optional: `round(value)` rounds to an integer.
 *
 * @returns The rounded number. It is a `number`, not a string, so trailing
 * zeros are not kept: `round(1.2, { decimalPlaces: 2 })` returns `1.2`. To
 * display a fixed number of digits, call `toFixed` on the result.
 *
 * @throws `TypeError`
 * - `value must be a finite number`: `value` is not a number, for example `"1.5"`, `null` or missing (`round()`).
 * - `options must be an object if defined`: `options` is defined but is `null`, a primitive, an array or a function.
 * - `decimalPlaces must be an integer (between 0 and 100)`: `decimalPlaces` is defined but is not a number, for example `"2"` or `null`.
 *
 * @throws `RangeError`
 * - `value must be a finite number`: `value` is `NaN`, `Infinity` or `-Infinity`.
 * - `decimalPlaces must be an integer (between 0 and 100)`: `decimalPlaces` is `NaN`, `Infinity`, `-Infinity`, a fraction such as `2.5`, negative or greater than 100.
 *
 * @example
 * ```ts
 * import { math } from "@thainanluiz/tssuper";
 *
 * math.round(3.14159, { decimalPlaces: 2 }); // 3.14
 * math.round(1.005, { decimalPlaces: 2 }); // 1.01
 * math.round(2.5); // 3
 * math.round(-2.5); // -3, where Math.round(-2.5) is -2
 * math.round(1.2, { decimalPlaces: 2 }).toFixed(2); // "1.20"
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/examples/math/round.ts | examples/math/round.ts}
 *
 * @since 0.2.1
 */
export function round(value: number, options?: RoundOptions): number {
  // Validate that value is a finite number: a value of the wrong type is a
  // TypeError, NaN or an infinity a RangeError (Number.isFinite doesn't convert)
  if (!Number.isFinite(value)) {
    const message = "value must be a finite number";
    throw typeof value === "number"
      ? new RangeError(message)
      : new TypeError(message);
  }

  // Validate that options is an object if defined (undefined means omitted)
  if (options !== undefined && !isProps(options)) {
    throw new TypeError("options must be an object if defined");
  }

  // An omitted decimalPlaces (absent or undefined) rounds to an integer
  const givenPlaces = options === undefined ? undefined : options.decimalPlaces;
  const decimalPlaces = givenPlaces === undefined ? 0 : givenPlaces;

  // Validate that decimalPlaces is an integer from 0 to 100: a value of the
  // wrong type is a TypeError, a number out of range or not an integer a
  // RangeError (-0 passes, and rounds as 0)
  if (
    !Number.isInteger(decimalPlaces) ||
    decimalPlaces < 0 ||
    decimalPlaces > MAX_DECIMAL_PLACES
  ) {
    const message = `decimalPlaces must be an integer (between 0 and ${MAX_DECIMAL_PLACES})`;
    throw typeof decimalPlaces === "number"
      ? new RangeError(message)
      : new TypeError(message);
  }

  return roundDecimal(value, decimalPlaces);
}
