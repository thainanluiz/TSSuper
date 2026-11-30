import { PROPS_MESSAGE, isProps } from "../../utils/isProps";
import type { FormatNumberProps } from "../types/formatNumberProps";

const MAX_DECIMAL_PLACES = 100;

/**
 * Move the decimal point of a number by editing its exponent in decimal
 * notation, avoiding the binary floating-point error of multiplying by a
 * power of ten (e.g. 1.005 * 100 === 100.49999999999999).
 */
function shiftDecimalPoint(value: number, places: number): number {
  const [mantissa, exponent = "0"] = String(value).split("e");
  return Number(`${mantissa}e${Number(exponent) + places}`);
}

/**
 * Round a number to a given number of decimal places. Halves are rounded away
 * from zero.
 *
 * @remarks
 * **Rounding uses the decimal value.** The number is rounded as JavaScript
 * prints it (`String(number)`), not by its binary value, so `1.005` with 2
 * decimal places gives `1.01`, where `(1.005).toFixed(2)` gives `"1.00"`. Other
 * examples: `-1.005` gives `-1.01`, `2.5` with 0 decimal places gives `3`,
 * `-2.5` gives `-3`, and `0.1 + 0.2` with 2 decimal places gives `0.3`.
 *
 * - Integers are returned unchanged. This includes every number of `2 ** 53`
 *   or more in absolute value, such as `1e21`.
 * - Numbers in exponential notation work: `1.5e-7` with 7 decimal places gives
 *   `2e-7`, and `1e-7` with 2 decimal places gives `0`.
 * - The result is never `-0`: `-0.001` with 2 decimal places gives `0`.
 *
 * Invalid input throws a `TypeError` for a value of the wrong type and a
 * `RangeError` for a value of the right type that is not allowed.
 *
 * @param props - The number and the decimal places, `{ number, decimalPlaces }`.
 *
 * @returns The rounded number. It is a `number`, not a string, so trailing
 * zeros are not kept: `{ number: 1.2, decimalPlaces: 2 }` returns `1.2`. To
 * display a fixed number of digits, call `toFixed` on the result.
 *
 * @throws `TypeError`
 * - `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
 * - `number must be a number`: `number` is not a number, for example `"1.5"`, `null` or missing.
 * - `decimalPlaces must be an integer`: `decimalPlaces` is not a number, for example `"2"`, `null` or missing.
 *
 * @throws `RangeError`
 * - `number must be a finite number`: `number` is `NaN`, `Infinity` or `-Infinity`.
 * - `decimalPlaces must be an integer`: `decimalPlaces` is `NaN`, `Infinity`, `-Infinity` or a fraction such as `2.5`.
 * - `decimalPlaces must be non-negative`: `decimalPlaces` is negative.
 * - `decimalPlaces must be at most 100`: `decimalPlaces` is greater than 100.
 *
 * @example
 * ```ts
 * import { math } from "@thainanluiz/tssuper";
 *
 * console.log(math.formatNumber({ number: 3.14159, decimalPlaces: 2 })); // 3.14
 * console.log(math.formatNumber({ number: 1.005, decimalPlaces: 2 })); // 1.01
 * console.log(math.formatNumber({ number: -2.5, decimalPlaces: 0 })); // -3
 * console.log(math.formatNumber({ number: 1.2, decimalPlaces: 2 }).toFixed(2)); // 1.20
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/examples/math/formatNumber.ts | examples/math/formatNumber.ts}
 *
 * @since 0.0.7
 */
export function formatNumber(props: FormatNumberProps): number {
  // Validate props before reading it: destructuring null or undefined would
  // throw the engine's own TypeError, whose text differs between engines
  if (!isProps(props)) {
    throw new TypeError(PROPS_MESSAGE);
  }

  const { number, decimalPlaces } = props;

  // Validate that number is a number
  if (typeof number !== "number") {
    throw new TypeError("number must be a number");
  }

  // Validate that number is a finite number
  if (!Number.isFinite(number)) {
    throw new RangeError("number must be a finite number");
  }

  // Validate that decimalPlaces is an integer: a value of the wrong type is a
  // TypeError, a number that is not an integer (NaN, Infinity, 2.5) a RangeError
  if (!Number.isInteger(decimalPlaces)) {
    const message = "decimalPlaces must be an integer";
    throw typeof decimalPlaces === "number"
      ? new RangeError(message)
      : new TypeError(message);
  }

  // Validate that decimalPlaces is non-negative
  if (decimalPlaces < 0) {
    throw new RangeError("decimalPlaces must be non-negative");
  }

  // Validate that decimalPlaces is within the supported range
  if (decimalPlaces > MAX_DECIMAL_PLACES) {
    throw new RangeError(`decimalPlaces must be at most ${MAX_DECIMAL_PLACES}`);
  }

  // Integers have nothing to round (this includes every number >= 2^53)
  if (Number.isInteger(number)) {
    return number === 0 ? 0 : number;
  }

  // Round the absolute value so halves are rounded away from zero
  const rounded = Math.round(
    shiftDecimalPoint(Math.abs(number), decimalPlaces)
  );
  const result = Math.sign(number) * shiftDecimalPoint(rounded, -decimalPlaces);

  // Normalize -0 (e.g. -0.001 rounded to 2 places) to 0
  return result === 0 ? 0 : result;
}
