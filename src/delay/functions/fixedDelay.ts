import { SIGNAL_MESSAGE, isAbortSignal } from "../../utils/abortSignal";
import { PROPS_MESSAGE, isProps } from "../../utils/isProps";
import type { FixedDelayProps } from "../types/fixedDelayProps";
import { MS_MESSAGE, isValidDelay } from "../../utils/isValidDelay";
import { startDelay } from "../utils/startDelay";

// A plain literal (2147483647 is MAX_DELAY_MS): bundlers can drop it from an
// app that imports only another function of the module, but not a template
// built from an imported constant
const BREAK_AT_MESSAGE = "breakAt must be a positive number if defined (at most 2147483647)";

/**
 * Wait `ms` milliseconds, or `breakAt` milliseconds if that is shorter, or
 * until `cancel` is called or `signal` aborts.
 *
 * @remarks
 * **Stopping early.** If `signal` aborts, the timers are cleared and the
 * promise rejects with the signal's reason, or with an Error named
 * "AbortError" and the message "This operation was aborted" if the signal has
 * no reason. If the signal is already aborted, the promise is rejected from
 * the start and no timer is started. `cancel` resolves the promise instead.
 *
 * **Details.**
 * - The elapsed time is measured with `Date.now()`. It is usually a few
 *   milliseconds more than the delay, because timers fire late rather than
 *   early, and a change to the system clock during the delay changes it:
 *   setting the clock back can even make it negative. In Firefox, which
 *   reduces the precision of the clock on purpose, it can also be a few
 *   milliseconds less than the delay.
 * - `ms` and `breakAt` can be fractions, such as `0.5`. The runtime truncates
 *   them to whole milliseconds, and Node.js waits at least 1 ms.
 * - The limit of 2147483647 ms (about 24.8 days) is the largest delay that
 *   `setTimeout` accepts. Larger values would overflow and fire almost at once.
 *
 * **Environment notes.**
 * - The pending timer keeps a Node.js process running until the delay ends,
 *   `cancel` is called or `signal` aborts.
 * - Browsers may slow down timers in background tabs, which makes the delay
 *   longer.
 *
 * Invalid input throws on the call, never through the promise: a `TypeError`
 * for a value of the wrong type and a `RangeError` for a value of the right
 * type that is not allowed. The checks run in this order, and the first that
 * fails is thrown: `props`, `ms`, `breakAt`, `returnElapsed` and `signal`, each
 * one's type before its value.
 *
 * @param props - The delay, `{ ms, breakAt, signal }`, with `returnElapsed` omitted or `false`.
 *
 * @returns An object `{ promise, cancel }`. The promise resolves with
 * `undefined` when the delay ends: after `ms`, after `breakAt` if that is
 * shorter, or when `cancel` is called. It rejects only if `signal` aborts,
 * with the signal's reason. `cancel` ends the delay, clears the pending timers
 * and resolves the promise right away; calling it after the delay has ended
 * does nothing.
 *
 * @throws `TypeError`
 * - `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
 * - `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"1000"`, `null` or missing.
 * - `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is defined but is not a number, for example `null` or `"500"`.
 * - `returnElapsed must be a boolean if defined`: `returnElapsed` is defined but is not a boolean, for example `null`, `"true"` or `1`.
 * - `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null`, an `AbortController` (pass `controller.signal` instead) or an `EventTarget`.
 *
 * @throws `RangeError`
 * - `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
 * - `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
 *
 * @example
 * ```ts
 * import { fixedDelay } from "@thainanluiz/tssuper/delay";
 *
 * // Wait up to 5 seconds; cancel() ends the wait early, and the promise resolves
 * const { promise, cancel } = fixedDelay({ ms: 5000 });
 * setTimeout(cancel, 1000);
 * console.log(await promise); // => undefined
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/delay/fixedDelay | examples/delay/fixedDelay/}, from the basic use to the advanced ones
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal | Stopping early with a signal}
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async | Choosing between delay and async}
 *
 * @since 0.0.10
 */
export function fixedDelay(props: FixedDelayProps & { returnElapsed?: false }): {
  /** Resolves with undefined when the delay ends, or rejects with the signal's reason if `signal` aborts. */
  promise: Promise<void>;
  /** Ends the delay immediately and resolves the promise with `undefined`. Does nothing once the promise has settled. */
  cancel: () => void;
};
/**
 * Wait `ms` milliseconds, or `breakAt` milliseconds if that is shorter, or
 * until `cancel` is called or `signal` aborts.
 *
 * @remarks
 * **Stopping early.** If `signal` aborts, the timers are cleared and the
 * promise rejects with the signal's reason, or with an Error named
 * "AbortError" and the message "This operation was aborted" if the signal has
 * no reason. If the signal is already aborted, the promise is rejected from
 * the start and no timer is started. `cancel` resolves the promise instead.
 *
 * **Details.**
 * - The elapsed time is measured with `Date.now()`. It is usually a few
 *   milliseconds more than the delay, because timers fire late rather than
 *   early, and a change to the system clock during the delay changes it:
 *   setting the clock back can even make it negative. In Firefox, which
 *   reduces the precision of the clock on purpose, it can also be a few
 *   milliseconds less than the delay.
 * - `ms` and `breakAt` can be fractions, such as `0.5`. The runtime truncates
 *   them to whole milliseconds, and Node.js waits at least 1 ms.
 * - The limit of 2147483647 ms (about 24.8 days) is the largest delay that
 *   `setTimeout` accepts. Larger values would overflow and fire almost at once.
 *
 * **Environment notes.**
 * - The pending timer keeps a Node.js process running until the delay ends,
 *   `cancel` is called or `signal` aborts.
 * - Browsers may slow down timers in background tabs, which makes the delay
 *   longer.
 *
 * Invalid input throws on the call, never through the promise: a `TypeError`
 * for a value of the wrong type and a `RangeError` for a value of the right
 * type that is not allowed. The checks run in this order, and the first that
 * fails is thrown: `props`, `ms`, `breakAt`, `returnElapsed` and `signal`, each
 * one's type before its value.
 *
 * @param props - The delay, `{ ms, breakAt, signal }`, with `returnElapsed: true`.
 *
 * @returns An object `{ promise, cancel }`. The promise resolves with the
 * elapsed time in milliseconds when the delay ends: after `ms`, after `breakAt`
 * if that is shorter, or when `cancel` is called. It rejects only if `signal`
 * aborts, with the signal's reason, even though `returnElapsed` is `true`.
 * `cancel` ends the delay, clears the pending timers and resolves the promise
 * right away; calling it after the delay has ended does nothing.
 *
 * @throws `TypeError`
 * - `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
 * - `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"1000"`, `null` or missing.
 * - `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is defined but is not a number, for example `null` or `"500"`.
 * - `returnElapsed must be a boolean if defined`: `returnElapsed` is defined but is not a boolean, for example `null`, `"true"` or `1`.
 * - `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null`, an `AbortController` (pass `controller.signal` instead) or an `EventTarget`.
 *
 * @throws `RangeError`
 * - `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
 * - `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
 *
 * @example
 * ```ts
 * import { fixedDelay } from "@thainanluiz/tssuper/delay";
 *
 * // Wait up to 5 seconds; cancel() ends the wait early, and the promise resolves
 * // with the time waited
 * const { promise, cancel } = fixedDelay({ ms: 5000, returnElapsed: true });
 * setTimeout(cancel, 1000);
 * console.log(await promise); // => ~1000
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/delay/fixedDelay | examples/delay/fixedDelay/}, from the basic use to the advanced ones
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal | Stopping early with a signal}
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async | Choosing between delay and async}
 *
 * @since 0.0.10
 */
export function fixedDelay(props: FixedDelayProps & { returnElapsed: true }): {
  /** Resolves with the elapsed time in milliseconds when the delay ends, or rejects with the signal's reason if `signal` aborts. */
  promise: Promise<number>;
  /** Ends the delay immediately and resolves the promise with the elapsed time. Does nothing once the promise has settled. */
  cancel: () => void;
};
/**
 * Wait `ms` milliseconds, or `breakAt` milliseconds if that is shorter, or
 * until `cancel` is called or `signal` aborts.
 *
 * @remarks
 * **Stopping early.** If `signal` aborts, the timers are cleared and the
 * promise rejects with the signal's reason, or with an Error named
 * "AbortError" and the message "This operation was aborted" if the signal has
 * no reason. If the signal is already aborted, the promise is rejected from
 * the start and no timer is started. `cancel` resolves the promise instead.
 *
 * **Details.**
 * - The elapsed time is measured with `Date.now()`. It is usually a few
 *   milliseconds more than the delay, because timers fire late rather than
 *   early, and a change to the system clock during the delay changes it:
 *   setting the clock back can even make it negative. In Firefox, which
 *   reduces the precision of the clock on purpose, it can also be a few
 *   milliseconds less than the delay.
 * - `ms` and `breakAt` can be fractions, such as `0.5`. The runtime truncates
 *   them to whole milliseconds, and Node.js waits at least 1 ms.
 * - The limit of 2147483647 ms (about 24.8 days) is the largest delay that
 *   `setTimeout` accepts. Larger values would overflow and fire almost at once.
 *
 * **Environment notes.**
 * - The pending timer keeps a Node.js process running until the delay ends,
 *   `cancel` is called or `signal` aborts.
 * - Browsers may slow down timers in background tabs, which makes the delay
 *   longer.
 *
 * Invalid input throws on the call, never through the promise: a `TypeError`
 * for a value of the wrong type and a `RangeError` for a value of the right
 * type that is not allowed. The checks run in this order, and the first that
 * fails is thrown: `props`, `ms`, `breakAt`, `returnElapsed` and `signal`, each
 * one's type before its value.
 *
 * @param props - The delay, `{ ms, breakAt, returnElapsed, signal }`.
 *
 * @returns An object `{ promise, cancel }`. The promise resolves when the
 * delay ends: after `ms`, after `breakAt` if that is shorter, or when `cancel`
 * is called. It resolves with the elapsed time in milliseconds if
 * `returnElapsed` is `true`, and with `undefined` otherwise; its type is
 * `Promise<number | void>` because `returnElapsed` is a `boolean` known only at
 * run time, as with props typed as `FixedDelayProps`. It rejects only if
 * `signal` aborts, with the signal's reason. `cancel` ends the delay, clears
 * the pending timers and resolves the promise right away; calling it after the
 * delay has ended does nothing.
 *
 * @throws `TypeError`
 * - `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
 * - `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"1000"`, `null` or missing.
 * - `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is defined but is not a number, for example `null` or `"500"`.
 * - `returnElapsed must be a boolean if defined`: `returnElapsed` is defined but is not a boolean, for example `null`, `"true"` or `1`.
 * - `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null`, an `AbortController` (pass `controller.signal` instead) or an `EventTarget`.
 *
 * @throws `RangeError`
 * - `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
 * - `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
 *
 * @example
 * ```ts
 * import { fixedDelay } from "@thainanluiz/tssuper/delay";
 *
 * // Wait up to 5 seconds; cancel() ends the wait early, and the promise resolves
 * const { promise, cancel } = fixedDelay({ ms: 5000 });
 * setTimeout(cancel, 1000);
 * console.log(await promise); // => undefined
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/delay/fixedDelay | examples/delay/fixedDelay/}, from the basic use to the advanced ones
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal | Stopping early with a signal}
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async | Choosing between delay and async}
 *
 * @since 0.0.10
 */
export function fixedDelay(props: FixedDelayProps): {
  /** Resolves when the delay ends, with the elapsed time in milliseconds if `returnElapsed` is true (undefined otherwise), or rejects with the signal's reason if `signal` aborts. */
  promise: Promise<number | void>;
  /** Ends the delay immediately and resolves the promise, with the elapsed time if `returnElapsed` is true. Does nothing once the promise has settled. */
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
