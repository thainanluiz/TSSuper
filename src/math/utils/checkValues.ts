/**
 * Validate the values of the functions that take an array of numbers: an
 * array (`Array.isArray`, so typed arrays, sets and other iterables are
 * rejected without being read) whose elements are all finite numbers. A hole
 * of a sparse array reads as `undefined`.
 *
 * `message` is the error for a value that is not an array, which each
 * function words in its own way. An element that fails throws
 * `values[i] must be a finite number`, with the index of the first one: a
 * `TypeError` if it is not a number, a `RangeError` for `NaN` and infinities.
 */
export function checkValues(values: readonly number[], message: string): void {
  if (!Array.isArray(values)) {
    throw new TypeError(message);
  }

  for (let i = 0; i < values.length; i++) {
    const value: unknown = values[i];
    if (!Number.isFinite(value)) {
      const itemMessage = `values[${i}] must be a finite number`;
      throw typeof value === "number"
        ? new RangeError(itemMessage)
        : new TypeError(itemMessage);
    }
  }
}
