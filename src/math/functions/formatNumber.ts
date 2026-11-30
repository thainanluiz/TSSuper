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
 * from zero based on the decimal value, so 1.005 becomes 1.01, and the result
 * is never -0.
 *
 * Invalid input throws a `TypeError` for a value of the wrong type and a
 * `RangeError` for a value of the right type that is not allowed.
 *
 * @param {FormatNumberProps} props { number, decimalPlaces }
 *
 * @returns {number} The rounded number.
 *
 * @throws {TypeError} props must be an object
 * @throws {TypeError} number must be a number
 * @throws {RangeError} number must be a finite number
 * @throws {TypeError | RangeError} decimalPlaces must be an integer
 * @throws {RangeError} decimalPlaces must be non-negative
 * @throws {RangeError} decimalPlaces must be at most 100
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
