import { SIGNAL_MESSAGE, abortReason, isAbortSignal } from "../../utils/abortSignal";
import { PROPS_MESSAGE, isProps } from "../../utils/isProps";
import type { FixedRepeaterProps } from "../types/fixedRepeaterProps";
import { isPromiseLike } from "../utils/isPromiseLike";
import { MS_MESSAGE, isValidDelay } from "../../utils/isValidDelay";

// A plain literal (9007199254740991 is Number.MAX_SAFE_INTEGER): bundlers can
// drop it from an app that imports only another function of the module, but
// not a template built from Number.MAX_SAFE_INTEGER
const TIMES_MESSAGE = "times must be a positive integer (at most 9007199254740991)";

/**
 * Call a function a fixed number of times at a fixed interval, without
 * overlapping calls.
 *
 * @remarks
 * **Timing.** The first call happens `ms` after `fixedRepeater` is called, and
 * each following call starts `ms` after the previous one started. A call that
 * takes longer than `ms` delays the next one, which then starts as soon as it
 * finishes. If the callback returns a promise or another thenable (an object
 * with a `then` method), the call finishes when that promise settles, so calls
 * never overlap. With `ms: 500`, a callback that takes 300 ms runs at about
 * 500, 1000 and 1500 ms; one whose promise takes 700 ms runs at about 500, 1200
 * and 1900 ms. If a callback promise never settles, the repeater waits
 * forever; call `cancel` or abort the signal to stop it.
 *
 * If `signal` aborts, the repetitions stop and the promise rejects right away
 * with the signal's reason, or with an Error named "AbortError" and the
 * message "This operation was aborted" if the signal has no reason, even while
 * a callback promise is pending. If the signal is already aborted, the
 * callback is never called and the promise is rejected from the start.
 * `cancel` resolves the promise with the number of calls made instead.
 *
 * **Details.**
 * - A callback that returns something other than a thenable, such as `42`,
 *   `null` or `{ then: "not a function" }`, is treated as synchronous.
 * - If reading `then` from the returned value throws, the repetitions stop and
 *   the promise rejects with that error.
 * - A thenable is followed only once, even if it calls its callbacks more than
 *   once.
 * - `cancel` before the first call resolves the promise with `0`.
 * - The time between calls is measured with `Date.now()`. If the system clock
 *   jumps during a call, the next wait can be shorter, down to 0, but never
 *   longer than `ms`.
 *
 * **Environment notes.**
 * - Between calls, the pending timer keeps a Node.js process running. While a
 *   callback promise is pending, the repeater has no timer of its own, so
 *   whatever the callback is waiting for is what keeps the process running.
 * - Browsers may slow down timers in background tabs.
 *
 * Invalid input throws on the call, never through the promise: a `TypeError`
 * for a value of the wrong type and a `RangeError` for a value of the right
 * type that is not allowed.
 *
 * @param props - The callback and its timing, `{ callback, ms, times, signal }`.
 *
 * @returns An object `{ promise, cancel }`. The promise resolves with the
 * number of calls made once the last call has finished, including its
 * promise. If the callback throws or its promise rejects, the repetitions stop
 * and the promise rejects with that error. If `signal` aborts, the repetitions
 * stop and the promise rejects right away with the signal's reason; the
 * number of calls made is lost, so use `cancel` if you need it. `cancel` stops
 * the repetitions and resolves the promise right away with the number of calls
 * made so far, counting a call still in progress; calling it after the promise
 * has settled does nothing. After `cancel` or an abort, nothing the current
 * call does changes the result: a promise it returned is not awaited and is
 * ignored even if it rejects, and an error it throws afterwards is ignored.
 *
 * @throws `TypeError`
 * - `props must be an object`: `props` is missing, `null`, a primitive, an array or a function (for example a callback passed in place of the props).
 * - `callback must be a function`: `callback` is not a function, for example `undefined` or a promise.
 * - `ms must be a positive number (at most 2147483647)`: `ms` is not a number.
 * - `times must be a positive integer (at most 9007199254740991)`: `times` is not a number, for example `"3"`, `null` or missing.
 * - `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null`, an `AbortController` (pass `controller.signal` instead) or an `EventTarget`.
 *
 * @throws `RangeError`
 * - `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
 * - `times must be a positive integer (at most 9007199254740991)`: `times` is `0`, negative, a fraction, `NaN`, `Infinity` or above 9007199254740991.
 *
 * @example
 * ```ts
 * import { delay } from "@thainanluiz/tssuper";
 *
 * // Synchronous callback: 3 calls, one every 200 ms
 * const count = await delay.fixedRepeater({
 *   callback: () => console.log("tick"),
 *   ms: 200,
 *   times: 3,
 * }).promise;
 * console.log(count); // 3
 *
 * // Async callback: poll until the work is done, at most 10 times
 * let attempts = 0;
 * const { promise, cancel } = delay.fixedRepeater({
 *   callback: async () => {
 *     attempts++;
 *     const done = attempts === 2; // stands for an async check, such as a fetch() call
 *     if (done) cancel();
 *   },
 *   ms: 500,
 *   times: 10,
 * });
 * console.log(await promise); // 2
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/examples/delay/fixedRepeater.ts | examples/delay/fixedRepeater.ts}
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/examples/delay/fixedRepeaterAsync.ts | examples/delay/fixedRepeaterAsync.ts}, with an async callback
 *
 * @since 0.0.12
 */
export function fixedRepeater(props: FixedRepeaterProps): {
  /**
   * Resolves with the number of calls made once the last call has finished,
   * or rejects with the callback's error or the signal's reason.
   */
  promise: Promise<number>;
  /** Stops the repetitions and resolves the promise with the number of calls made so far. */
  cancel: () => void;
} {
  // Validate props before reading it: destructuring null or undefined would
  // throw the engine's own TypeError, whose text differs between engines.
  // A function passed in place of the props is rejected here too.
  if (!isProps(props)) {
    throw new TypeError(PROPS_MESSAGE);
  }

  const { callback, ms, times, signal } = props;

  // Validate that callback is a function
  if (typeof callback !== "function") {
    throw new TypeError("callback must be a function");
  }

  // Validate that ms is a positive number within the timer limit: a value of
  // the wrong type is a TypeError, a number out of range a RangeError
  if (!isValidDelay(ms)) {
    throw typeof ms === "number"
      ? new RangeError(MS_MESSAGE)
      : new TypeError(MS_MESSAGE);
  }

  // Validate that times is a positive safe integer: a value of the wrong type
  // is a TypeError, any other number a RangeError. The call counter stops
  // growing at 2^53 (2^53 + 1 rounds back to 2^53), so a larger times would
  // never be reached and the repeater would never resolve on its own. The
  // limit is MAX_SAFE_INTEGER, the same bound randomInt uses.
  if (!Number.isSafeInteger(times) || times <= 0) {
    throw typeof times === "number"
      ? new RangeError(TIMES_MESSAGE)
      : new TypeError(TIMES_MESSAGE);
  }

  // Validate that signal is an abort signal if defined (an aborted signal is
  // valid: it rejects the promise instead)
  if (signal !== undefined && !isAbortSignal(signal)) {
    throw new TypeError(SIGNAL_MESSAGE);
  }

  // Like fetch: a signal aborted before the call rejects the promise, and the
  // callback is never called
  if (signal !== undefined && signal.aborted) {
    return { promise: Promise.reject(abortReason(signal)), cancel: () => {} };
  }

  let count = 0;
  let settled = false;
  let startedAt = 0;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let removeListener = () => {};
  let resolvePromise!: (count: number) => void;
  let rejectPromise!: (reason: unknown) => void;

  const promise = new Promise<number>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });

  // Settle the promise once, clearing the pending timer and removing the
  // abort listener; later calls (after cancel, for example) do nothing
  const settle = (outcome: () => void) => {
    if (settled) return;
    settled = true;
    clearTimeout(timeoutId);
    removeListener();
    outcome();
  };

  const fail = (error: unknown) => settle(() => rejectPromise(error));

  // Called once the current call has finished, including its promise
  const next = () => {
    if (settled) return;
    if (count >= times) {
      settle(() => resolvePromise(count));
      return;
    }

    // Start the next call ms after the current one started (the setInterval
    // rhythm), or right away if the current one took longer than ms.
    // The measured time is clamped to [0, ms]: a system clock that jumps can
    // shorten or stretch one wait, never beyond 0 or ms, and the delay is
    // never negative. A wait of 0 still goes through setTimeout, because
    // calling run() directly would recurse synchronously and block the
    // event loop until the last call.
    const elapsed = Math.min(Math.max(Date.now() - startedAt, 0), ms);
    timeoutId = setTimeout(run, ms - elapsed);
  };

  const run = () => {
    count++;
    startedAt = Date.now();

    // Reading `then` can throw too (a getter, a revoked Proxy), so the
    // thenable check stays inside the try, together with the call
    let pending: PromiseLike<unknown> | undefined;
    try {
      const result = callback();
      if (isPromiseLike(result)) pending = result;
    } catch (error) {
      fail(error);
      return;
    }

    if (pending) {
      // Promise.resolve adopts any thenable safely: it settles only once,
      // even if the thenable calls back twice or throws from then
      Promise.resolve(pending).then(next, fail);
    } else {
      next();
    }
  };

  timeoutId = setTimeout(run, ms);

  if (signal !== undefined) {
    // An abort rejects at once, even while a callback promise is pending (it
    // is then ignored, as after cancel). The reason is read from the signal,
    // not from the event: polyfills may call the listener without one.
    const onAbort = () => fail(abortReason(signal));
    signal.addEventListener("abort", onAbort);
    removeListener = () => signal.removeEventListener("abort", onAbort);
  }

  // Return the promise and a cancel function
  return {
    promise,
    cancel: () => settle(() => resolvePromise(count)),
  };
}
