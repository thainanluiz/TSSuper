/**
 * The fraction `numerator / denominator` (with `denominator` positive),
 * rounded once to the nearest number, ties to even. Never -0. Beyond the range
 * of numbers it is `Infinity` or `-Infinity`, as the rounding of IEEE 754
 * gives.
 *
 * The quotient is taken in units of the last place of the result (2^-52 of
 * its leading power of two, or 2^-1074 for a subnormal result), rounded with
 * the exact remainder, and converted with `Number(bigint)`, which is exact for
 * an integer up to 2^53. Multiplying it by that unit, a power of two, is exact
 * too. `Number(string)` would not do: the standard rounds a decimal text
 * correctly only up to 20 significant digits.
 */
export function roundQuotient(numerator: bigint, denominator: bigint): number {
  if (numerator === 0n) return 0;
  const negative = numerator < 0n;
  const magnitude = negative ? -numerator : numerator;

  // floor(log2(magnitude / denominator)): from the bit lengths, which give it
  // or one more, then one comparison
  let e = magnitude.toString(2).length - denominator.toString(2).length;
  const left = e < 0 ? magnitude << BigInt(-e) : magnitude;
  const right = e > 0 ? denominator << BigInt(e) : denominator;
  if (left < right) e--;

  // The quotient in units of the last place, rounded to the nearest integer,
  // ties to even
  const unit = Math.max(e, -1022) - 52;
  const dividend = unit < 0 ? magnitude << BigInt(-unit) : magnitude;
  const divisor = unit > 0 ? denominator << BigInt(unit) : denominator;
  let quotient = dividend / divisor;
  const twice = (dividend - quotient * divisor) * 2n;
  if (twice > divisor || (twice === divisor && (quotient & 1n) === 1n)) quotient++;

  const result = Number(quotient) * 2 ** unit;
  return result === 0 ? 0 : negative ? -result : result;
}
