/**
 * Largest delay accepted by setTimeout/setInterval (2^31 - 1 ms, ~24.8 days).
 * Bigger values overflow and the timer fires almost at once instead (after
 * 1 ms in Node.js).
 */
export const MAX_DELAY_MS = 2147483647;

/**
 * Error message for an invalid `ms`, shared by every function that takes one.
 * A plain literal (2147483647 is MAX_DELAY_MS): bundlers drop an unused
 * top-level constant only when it is one. A template built from MAX_DELAY_MS
 * would stay in the bundle of an app that imports, from a module that uses
 * this file, only a function that doesn't (retry, next to timeout).
 */
export const MS_MESSAGE = "ms must be a positive number (at most 2147483647)";

/**
 * Check that a value can be safely used as a timer delay: a positive number
 * no greater than MAX_DELAY_MS (rejects NaN and Infinity).
 */
export function isValidDelay(value: unknown): value is number {
  return typeof value === "number" && value > 0 && value <= MAX_DELAY_MS;
}
