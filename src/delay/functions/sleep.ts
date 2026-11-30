import { SIGNAL_MESSAGE, isAbortSignal } from "../../utils/abortSignal";
import { isProps } from "../../utils/isProps";
import type { SleepOptions } from "../types/sleepOptions";
import { MS_MESSAGE, isValidDelay } from "../utils/isValidDelay";
import { startDelay } from "../utils/startDelay";

/**
 * Wait `ms` milliseconds, or until `signal` aborts.
 *
 * The promise resolves with undefined after `ms`. If `signal` aborts during
 * the wait, the timer is cleared and the promise rejects right away with the
 * signal's reason, or with an Error named "AbortError" and the message "This
 * operation was aborted" if the signal has no reason. If the signal is already
 * aborted, `sleep` doesn't throw: it returns a promise that is already
 * rejected, without starting a timer. To end a wait with `cancel`, stop it at
 * `breakAt` or get the elapsed time, use `fixedDelay`.
 *
 * Invalid input throws on the call, never through the promise: a `TypeError`
 * for a value of the wrong type and a `RangeError` for a value of the right
 * type that is not allowed.
 *
 * @param {number} ms Delay in milliseconds (positive, at most 2147483647)
 * @param {SleepOptions} [options] { signal }
 *
 * @returns {Promise<void>} A promise that resolves with undefined after `ms`,
 * or rejects with the signal's reason if `signal` aborts first.
 *
 * @throws {TypeError | RangeError} ms must be a positive number (at most 2147483647)
 * @throws {TypeError} options must be an object if defined
 * @throws {TypeError} signal must be an AbortSignal if defined
 */
export function sleep(ms: number, options?: SleepOptions): Promise<void> {
  // Validate that ms is a positive number within the timer limit: a value of
  // the wrong type is a TypeError, a number out of range a RangeError
  if (!isValidDelay(ms)) {
    throw typeof ms === "number"
      ? new RangeError(MS_MESSAGE)
      : new TypeError(MS_MESSAGE);
  }

  // Validate that options is an object if defined (undefined means omitted)
  if (options !== undefined && !isProps(options)) {
    throw new TypeError("options must be an object if defined");
  }

  // Validate that signal is an abort signal if defined
  const signal = options === undefined ? undefined : options.signal;
  if (signal !== undefined && !isAbortSignal(signal)) {
    throw new TypeError(SIGNAL_MESSAGE);
  }

  // Without returnElapsed, the delay resolves with undefined
  return startDelay(ms, undefined, false, signal).promise as Promise<void>;
}
