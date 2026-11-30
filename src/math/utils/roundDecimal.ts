/** Most decimal places that round and formatNumber accept. */
export const MAX_DECIMAL_PLACES = 100;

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
 * Round a number to a number of decimal places, halves away from zero, by its
 * decimal value (as `String(number)` prints it), not its binary value.
 * Integers are returned unchanged, and the result is never -0.
 *
 * The input must already be validated: `number` finite, and `decimalPlaces`
 * an integer from 0 to 100.
 */
export function roundDecimal(number: number, decimalPlaces: number): number {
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
