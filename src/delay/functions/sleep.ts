import { SIGNAL_MESSAGE, isAbortSignal } from "../../utils/abortSignal";
import { isProps } from "../../utils/isProps";
import type { SleepOptions } from "../types/sleepOptions";
import { MS_MESSAGE, isValidDelay } from "../../utils/isValidDelay";
import { startDelay } from "../utils/startDelay";

/**
 * Wait `ms` milliseconds, or until `signal` aborts.
 *
 * @remarks
 * It is a validated `new Promise((resolve) => setTimeout(resolve, ms))` that
 * can be stopped with an abort signal.
 *
 * **Stopping early.** If `signal` aborts during the wait, the timer is cleared
 * and the promise rejects right away with the signal's reason, or with an
 * Error named "AbortError" and the message "This operation was aborted" if the
 * signal has no reason. If the signal is already aborted, `sleep` doesn't
 * throw: it returns a promise that is already rejected, without starting a
 * timer.
 *
 * **Details.**
 * - `ms` follows the same rules as in `fixedDelay`: `sleep(0)` throws a
 *   `RangeError`, fractions such as `0.5` are truncated by the runtime
 *   (Node.js waits at least 1 ms), and 2147483647 ms (about 24.8 days) is the
 *   largest delay `setTimeout` accepts.
 * - `sleep(500)`, `sleep(500, {})` and `sleep(500, { signal: undefined })` are
 *   the same.
 * - The time is not measured. To get the elapsed time, use `fixedDelay` with
 *   `returnElapsed: true`.
 *
 * **Environment notes.**
 * - The pending timer keeps a Node.js process running until the wait ends or
 *   the signal aborts.
 * - Browsers may slow down timers in background tabs, which makes the wait
 *   longer.
 *
 * Invalid input throws on the call, never through the promise: a `TypeError`
 * for a value of the wrong type and a `RangeError` for a value of the right
 * type that is not allowed. The checks run in this order, and the first that
 * fails is thrown: `ms`, `options` and `signal`, each one's type before its
 * value.
 *
 * @param ms - Delay in milliseconds (positive, at most 2147483647).
 * @param options - The options, `{ signal }`. Optional.
 *
 * @returns A promise that resolves with `undefined` after `ms` milliseconds.
 * It rejects only if `signal` aborts, with the signal's reason. `sleep`
 * returns the promise itself, not `{ promise, cancel }`: to stop a wait from
 * the code that started it, abort its signal, or use `fixedDelay`, which also
 * has `cancel`, `breakAt` and `returnElapsed`.
 *
 * @throws `TypeError`
 * - `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"1000"`, `null` or missing (`sleep()`).
 * - `options must be an object if defined`: `options` is defined but is `null`, a primitive, an array or a function.
 * - `signal must be an AbortSignal if defined`: `options.signal` is defined but is not an abort signal, for example `null`, an `AbortController` (pass `controller.signal` instead) or an `EventTarget`.
 *
 * @throws `RangeError`
 * - `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
 *
 * @example
 * ```ts
 * import { sleep } from "@thainanluiz/tssuper/delay";
 *
 * await sleep(500); // wait half a second
 *
 * // A signal stops the wait early: AbortSignal.timeout(1000) aborts after 1 second
 * // with a TimeoutError, and sleep rejects with it
 * await sleep(5000, { signal: AbortSignal.timeout(1000) }).catch((error) => {
 *   console.log(error.name); // => TimeoutError
 * });
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/delay/sleep | examples/delay/sleep/}, from the basic use to the advanced ones
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal | Stopping early with a signal}
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async | Choosing between delay and async}
 *
 * @since 0.2.0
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
