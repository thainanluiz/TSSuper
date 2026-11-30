/**
 * Largest delay accepted by setTimeout/setInterval (2^31 - 1 ms, ~24.8 days).
 * Bigger values overflow and the timer fires almost at once instead (after
 * 1 ms in Node.js).
 */
export const MAX_DELAY_MS = 2147483647;

/** Error message for an invalid `ms`, shared by every function that takes one. */
export const MS_MESSAGE = `ms must be a positive number (at most ${MAX_DELAY_MS})`;

/**
 * Check that a value can be safely used as a timer delay: a positive number
 * no greater than MAX_DELAY_MS (rejects NaN and Infinity).
 */
export function isValidDelay(value: unknown): value is number {
  return typeof value === "number" && value > 0 && value <= MAX_DELAY_MS;
}
