import { SIGNAL_MESSAGE, isAbortSignal } from "../../utils/abortSignal";
import { PROPS_MESSAGE, isProps } from "../../utils/isProps";
import type { FixedDelayProps } from "../types/fixedDelayProps";
import { MS_MESSAGE, isValidDelay } from "../utils/isValidDelay";
import { startDelay } from "../utils/startDelay";

// A plain literal (2147483647 is MAX_DELAY_MS): bundlers can drop it from an
// app that imports only another function of the module, but not a template
// built from an imported constant
const BREAK_AT_MESSAGE = "breakAt must be a positive number if defined (at most 2147483647)";

/**
 * Wait `ms` milliseconds, or `breakAt` milliseconds if that is shorter, or
 * until `cancel` is called or `signal` aborts.
 *
 * If `signal` aborts, the timers are cleared and the promise rejects with the
 * signal's reason, or with an Error named "AbortError" and the message "This
 * operation was aborted" if the signal has no reason. If the signal is already
 * aborted, the promise is rejected from the start and no timer is started.
 * `cancel` resolves the promise instead.
 *
 * Invalid input throws on the call, never through the promise: a `TypeError`
 * for a value of the wrong type and a `RangeError` for a value of the right
 * type that is not allowed.
 *
 * @param {FixedDelayProps} props { ms, breakAt, signal } with returnElapsed omitted or false
 *
 * @returns {object} An object containing the promise, which resolves with
 * undefined when the delay ends (or rejects with the signal's reason if
 * `signal` aborts), and a cancel function that ends it immediately.
 *
 * @throws {TypeError} props must be an object
 * @throws {TypeError | RangeError} ms must be a positive number (at most 2147483647)
 * @throws {TypeError | RangeError} breakAt must be a positive number if defined (at most 2147483647)
 * @throws {TypeError} returnElapsed must be a boolean if defined
 * @throws {TypeError} signal must be an AbortSignal if defined
 */
export function fixedDelay(props: FixedDelayProps & { returnElapsed?: false }): {
  promise: Promise<void>;
  cancel: () => void;
};
/**
 * Wait `ms` milliseconds, or `breakAt` milliseconds if that is shorter, or
 * until `cancel` is called or `signal` aborts.
 *
 * If `signal` aborts, the timers are cleared and the promise rejects with the
 * signal's reason, or with an Error named "AbortError" and the message "This
 * operation was aborted" if the signal has no reason. If the signal is already
 * aborted, the promise is rejected from the start and no timer is started.
 * `cancel` resolves the promise instead.
 *
 * Invalid input throws on the call, never through the promise: a `TypeError`
 * for a value of the wrong type and a `RangeError` for a value of the right
 * type that is not allowed.
 *
 * @param {FixedDelayProps} props { ms, breakAt, signal } with returnElapsed: true
 *
 * @returns {object} An object containing the promise, which resolves with the
 * elapsed time in milliseconds when the delay ends (or rejects with the
 * signal's reason if `signal` aborts), and a cancel function that ends it
 * immediately.
 *
 * @throws {TypeError} props must be an object
 * @throws {TypeError | RangeError} ms must be a positive number (at most 2147483647)
 * @throws {TypeError | RangeError} breakAt must be a positive number if defined (at most 2147483647)
 * @throws {TypeError} returnElapsed must be a boolean if defined
 * @throws {TypeError} signal must be an AbortSignal if defined
 */
export function fixedDelay(props: FixedDelayProps & { returnElapsed: true }): {
  promise: Promise<number>;
  cancel: () => void;
};
/**
 * Wait `ms` milliseconds, or `breakAt` milliseconds if that is shorter, or
 * until `cancel` is called or `signal` aborts.
 *
 * If `signal` aborts, the timers are cleared and the promise rejects with the
 * signal's reason, or with an Error named "AbortError" and the message "This
 * operation was aborted" if the signal has no reason. If the signal is already
 * aborted, the promise is rejected from the start and no timer is started.
 * `cancel` resolves the promise instead.
 *
 * Invalid input throws on the call, never through the promise: a `TypeError`
 * for a value of the wrong type and a `RangeError` for a value of the right
 * type that is not allowed.
 *
 * @param {FixedDelayProps} props { ms, breakAt, returnElapsed, signal }
 *
 * @returns {object} An object containing the promise, which resolves when the
 * delay ends with the elapsed time in milliseconds if returnElapsed is true
 * (undefined otherwise) or rejects with the signal's reason if `signal`
 * aborts, and a cancel function that ends it immediately.
 *
 * @throws {TypeError} props must be an object
 * @throws {TypeError | RangeError} ms must be a positive number (at most 2147483647)
 * @throws {TypeError | RangeError} breakAt must be a positive number if defined (at most 2147483647)
 * @throws {TypeError} returnElapsed must be a boolean if defined
 * @throws {TypeError} signal must be an AbortSignal if defined
 */
export function fixedDelay(props: FixedDelayProps): {
  promise: Promise<number | void>;
  cancel: () => void;
};
export function fixedDelay(props: FixedDelayProps): {
  promise: Promise<number | void>;
  cancel: () => void;
} {
  // Validate props before reading it: destructuring null or undefined would
  // throw the engine's own TypeError, whose text differs between engines
  if (!isProps(props)) {
    throw new TypeError(PROPS_MESSAGE);
  }

  const { ms, breakAt, returnElapsed, signal } = props;

  // Validate that ms is a positive number within the timer limit: a value of
  // the wrong type is a TypeError, a number out of range a RangeError
  if (!isValidDelay(ms)) {
    throw typeof ms === "number"
      ? new RangeError(MS_MESSAGE)
      : new TypeError(MS_MESSAGE);
  }

  // Validate that breakAt is a positive number within the timer limit if
  // defined (undefined means omitted; null is a value of the wrong type)
  if (breakAt !== undefined && !isValidDelay(breakAt)) {
    throw typeof breakAt === "number"
      ? new RangeError(BREAK_AT_MESSAGE)
      : new TypeError(BREAK_AT_MESSAGE);
  }

  // Validate that returnElapsed is a boolean if defined
  if (returnElapsed !== undefined && typeof returnElapsed !== "boolean") {
    throw new TypeError("returnElapsed must be a boolean if defined");
  }

  // Validate that signal is an abort signal if defined (an aborted signal is
  // valid: it rejects the promise instead)
  if (signal !== undefined && !isAbortSignal(signal)) {
    throw new TypeError(SIGNAL_MESSAGE);
  }

  // Start the timers and return the promise and a cancel function
  return startDelay(ms, breakAt, returnElapsed, signal);
}
