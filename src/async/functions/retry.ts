import { SIGNAL_MESSAGE, abortReason, isAbortSignal } from "../../utils/abortSignal";
import { isProps } from "../../utils/isProps";
import type { RetryOptions } from "../types/retryOptions";
import type { TaskSignal } from "../types/taskSignal";

const DEFAULT_ATTEMPTS = 3;
// The largest delay setTimeout accepts, MAX_DELAY_MS of src/utils/isValidDelay.ts.
// Kept as a local plain literal on purpose: when this was written, importing
// the shared constant was measured to cost bytes in every bundle, and a file
// of its own would add an import to each module. Measure the bundles again
// before replacing it with the import.
const MAX_DELAY_MS = 2147483647;
const ATTEMPTS_MESSAGE = "attempts must be a positive integer (at most 9007199254740991)";
const DELAY_MESSAGE = "delay must be a number from 0 to 2147483647 or a function";
const DELAY_RESULT_MESSAGE = "delay must return a number from 0 to 2147483647";

/** Whether a value can be a wait between calls: a number from 0 to MAX_DELAY_MS. */
function isRetryDelay(value: unknown): value is number {
  return typeof value === "number" && value >= 0 && value <= MAX_DELAY_MS;
}

/**
 * Call `fn` until it succeeds, up to `attempts` calls in all, waiting `delay`
 * milliseconds after each failure.
 *
 * @remarks
 * **Calls.** The first call happens right away, during the call to `retry`.
 * `fn` gets the number of the call, from 1, and a signal (see below). A throw
 * or a rejected promise counts as a failed call; any other result, including
 * `undefined` or a value that is not a thenable, is a success. A thenable is
 * followed once, even if it calls back more than once, and a `then` that
 * throws counts as a failure.
 *
 * **After a failure.** If calls are left and `shouldRetry` doesn't return
 * `false`, `retry` waits `delay` milliseconds and calls `fn` again. When the
 * calls run out, or `shouldRetry` returns `false`, the promise rejects with the
 * error of the last call, as it came, not wrapped. `shouldRetry` is not called
 * after the last call. If `shouldRetry` or the `delay` function throws, the
 * promise rejects with that error.
 *
 * **Waits.** `delay` is a number of milliseconds, or a function that gets the
 * call that failed and its error ({@link RetryContext}) and returns one. `0`
 * retries on the next turn of the event loop. `retry` adds no backoff or jitter
 * of its own: the `delay` function is where they go, as in the second example.
 * A value the `delay` function returns is checked when it returns: anything
 * other than a number from 0 to 2147483647 rejects the promise with a
 * `TypeError` or a `RangeError` (`delay must return a number from 0 to
 * 2147483647`), without another call.
 *
 * **The signal.** `fn` gets a signal of its own, typed {@link TaskSignal}: the
 * same object on every call, always given, even without the `signal` option.
 * Pass it on to the work, as in `fetch(url, { signal })`. It aborts only when
 * the `signal` option aborts, with the same reason, before the promise
 * rejects; it is not aborted when `retry` ends any other way.
 *
 * **Stopping early.** If `signal` aborts during a call or a wait, the wait is
 * cleared and the promise rejects right away with the signal's reason, or with
 * an Error named "AbortError" and the message "This operation was aborted" if
 * the signal has no reason; the result of the call in progress is then
 * ignored. If the signal is already aborted, `fn` is never called and the
 * promise is rejected from the start. However `retry` ends, its abort listener
 * is removed. `retry` returns only the promise, with no `cancel` function:
 * stop it with the signal.
 *
 * Invalid input throws on the call, never through the promise: a `TypeError`
 * for a value of the wrong type and a `RangeError` for a value of the right
 * type that is not allowed. The checks run in this order, and the first that
 * fails is thrown: `fn`, `options`, `attempts`, `delay`, `shouldRetry` and
 * `signal`, each one's type before its value.
 *
 * @typeParam R - What `fn` returns: a value or a promise, whose awaited value the promise of `retry` resolves with.
 *
 * @param fn -The work to try, called with the number of the call and a signal. It can return a value or a promise.
 * @param options - The options, `{ attempts, delay, shouldRetry, signal }`. Optional.
 *
 * @returns A promise that resolves with the result of the first call that
 * succeeds. It rejects with the error of the last call; with the signal's
 * reason; with the error that `shouldRetry` or the `delay` function throws; or
 * with a `TypeError` or a `RangeError`, `delay must return a number from 0 to
 * 2147483647`, when the `delay` function returns anything else.
 *
 * @throws `TypeError`
 * - `fn must be a function`: `fn` is not a function, for example a promise, or missing.
 * - `options must be an object if defined`: `options` is defined but is `null`, a primitive, an array or a function.
 * - `attempts must be a positive integer (at most 9007199254740991)`: `attempts` is defined but is not a number, for example `"3"` or `null`.
 * - `delay must be a number from 0 to 2147483647 or a function`: `delay` is defined but is neither a number nor a function, for example `"100"` or `null`.
 * - `shouldRetry must be a function if defined`: `shouldRetry` is defined but is not a function.
 * - `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null` or an `AbortController` (pass `controller.signal` instead).
 *
 * @throws `RangeError`
 * - `attempts must be a positive integer (at most 9007199254740991)`: `attempts` is `0`, negative, a fraction, `NaN`, `Infinity` or above 9007199254740991.
 * - `delay must be a number from 0 to 2147483647 or a function`: `delay` is negative, `NaN`, `Infinity` or above 2147483647.
 *
 * @example
 * ```ts
 * import { retry } from "@thainanluiz/tssuper/async";
 *
 * // The first call fails, so retry calls it again
 * const result = await retry((attempt) => {
 *   if (attempt === 1) throw new Error("Not yet");
 *   return "ok";
 * });
 * console.log(result); // => ok
 * ```
 *
 * @example
 * Exponential backoff with full jitter: a random wait of up to 100, 200, 400…
 * milliseconds after the first, second, third… failure, never more than 5
 * seconds.
 *
 * ```ts
 * import { retry, type TaskSignal } from "@thainanluiz/tssuper/async";
 *
 * // fetch resolves even on an HTTP error, so throw to have it retried
 * async function load(signal: TaskSignal) {
 *   const response = await fetch("https://example.com/data.json", { signal });
 *   if (!response.ok) throw new Error(`HTTP ${response.status}`);
 *   return response;
 * }
 *
 * const response = await retry((_, signal) => load(signal), {
 *   attempts: 5,
 *   delay: ({ attempt }) => Math.random() * Math.min(100 * 2 ** (attempt - 1), 5000),
 * });
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/async/retry | examples/async/retry/}, from the basic use to the advanced ones
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async | Choosing between delay and async}
 *
 * @since 0.2.2
 */
export function retry<R>(
  fn: (attempt: number, signal: TaskSignal) => R,
  options?: RetryOptions
): Promise<Awaited<R>> {
  // Validate that fn is a function
  if (typeof fn !== "function") {
    throw new TypeError("fn must be a function");
  }

  // Validate that options is an object if defined (undefined means omitted)
  if (options !== undefined && !isProps(options)) {
    throw new TypeError("options must be an object if defined");
  }

  // An omitted option (absent or undefined) takes its default
  const {
    attempts = DEFAULT_ATTEMPTS,
    delay = 0,
    shouldRetry,
    signal,
  }: RetryOptions = options === undefined ? {} : options;

  // Validate that attempts is a positive safe integer: a value of the wrong
  // type is a TypeError, any other number a RangeError
  if (!Number.isSafeInteger(attempts) || attempts <= 0) {
    throw typeof attempts === "number"
      ? new RangeError(ATTEMPTS_MESSAGE)
      : new TypeError(ATTEMPTS_MESSAGE);
  }

  // Validate that delay is a function or a wait from 0 to MAX_DELAY_MS
  if (typeof delay !== "function" && !isRetryDelay(delay)) {
    throw typeof delay === "number"
      ? new RangeError(DELAY_MESSAGE)
      : new TypeError(DELAY_MESSAGE);
  }

  // Validate that shouldRetry is a function if defined
  if (shouldRetry !== undefined && typeof shouldRetry !== "function") {
    throw new TypeError("shouldRetry must be a function if defined");
  }

  // Validate that signal is an abort signal if defined (an aborted signal is
  // valid: it rejects the promise instead)
  if (signal !== undefined && !isAbortSignal(signal)) {
    throw new TypeError(SIGNAL_MESSAGE);
  }

  // Like fetch: a signal aborted before the call rejects the promise, and fn
  // is never called
  if (signal !== undefined && signal.aborted) {
    return Promise.reject(abortReason(signal));
  }

  // The signal given to fn: one for the whole retry, aborted only when the
  // signal option aborts
  const controller = new AbortController();

  return new Promise<Awaited<R>>((resolve, reject) => {
    let attempt = 0;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    // Settle the promise once, clearing the pending wait and removing the
    // abort listener; later outcomes, such as a call that ends after an
    // abort, do nothing
    const finish = (outcome: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (signal !== undefined) signal.removeEventListener("abort", onAbort);
      outcome();
    };

    // The reason is read once, so the signal of fn and the rejection get the
    // same value (even the fallback AbortError), and fn's signal aborts first
    const onAbort = () => {
      const reason = abortReason(signal!);
      controller.abort(reason);
      finish(() => reject(reason));
    };

    const fail = (error: unknown) => {
      if (settled) return;
      let wait: unknown;
      try {
        // shouldRetry is asked only while calls are left, and only false stops
        if (attempt >= attempts || (shouldRetry !== undefined && shouldRetry(error, attempt) === false)) {
          finish(() => reject(error));
          return;
        }
        wait = typeof delay === "function" ? delay({ attempt, error }) : delay;
      } catch (thrown) {
        finish(() => reject(thrown));
        return;
      }

      // The wait a delay function returns is only known now: an invalid one
      // rejects the promise, since there is no call left to throw from
      if (!isRetryDelay(wait)) {
        finish(() =>
          reject(
            typeof wait === "number"
              ? new RangeError(DELAY_RESULT_MESSAGE)
              : new TypeError(DELAY_RESULT_MESSAGE)
          )
        );
        return;
      }

      // shouldRetry or the delay function may have aborted the signal: then
      // the promise is settled, and no wait is started
      if (!settled) timer = setTimeout(run, wait);
    };

    const run = () => {
      attempt++;
      let result: R;
      try {
        result = fn(attempt, controller.signal as TaskSignal);
      } catch (error) {
        fail(error);
        return;
      }
      // Promise.resolve adopts any thenable safely: it settles only once,
      // even if the thenable calls back twice or throws from then
      Promise.resolve(result).then((value) => finish(() => resolve(value)), fail);
    };

    if (signal !== undefined) signal.addEventListener("abort", onAbort);
    run();
  });
}
