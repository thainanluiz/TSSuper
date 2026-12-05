import { SIGNAL_MESSAGE, abortReason, isAbortSignal } from "../../utils/abortSignal";
import { PROPS_MESSAGE, isProps } from "../../utils/isProps";
import { MS_MESSAGE, isValidDelay } from "../../utils/isValidDelay";
import type { TaskSignal } from "../types/taskSignal";
import type { TimeoutProps } from "../types/timeoutProps";

/**
 * Run `task` with a time limit: the promise rejects with a `TimeoutError` if
 * the task hasn't settled after `ms` milliseconds.
 *
 * @remarks
 * **The task.** `task` is called right away, during the call to `timeout`,
 * with a signal of its own, typed {@link TaskSignal}. Pass it on to the work,
 * as in `fetch(url, { signal })`: when the time runs out, that signal aborts,
 * so the work stops too, not only the wait for it. A throw counts as a
 * rejection. `task` must be a function: a promise you already have can be
 * passed as `() => promise`, but `timeout` can't stop it, so the work goes on
 * and only the wait for it stops.
 *
 * **The time limit.** It counts from the call to `timeout`: the timer starts
 * before `task` is called. The first outcome wins.
 * - If the task settles first, the promise resolves or rejects with its result
 *   or error, the timer is cleared, and the signal of the task is not aborted.
 * - If the time runs out first, the signal of the task aborts and then the
 *   promise rejects, both with the same new `Error`, named `"TimeoutError"`,
 *   with the message `This operation timed out after <ms> ms`. Test it with
 *   `error.name === "TimeoutError"`, which also matches the error of
 *   `AbortSignal.timeout()`.
 * - A task that schedules a timer of its own with the same `ms` loses: the
 *   timer of `timeout` was started first.
 * - A result that comes later is ignored, and a later rejection is handled,
 *   so it doesn't become an unhandled rejection.
 *
 * **Stopping early.** If `signal` aborts first, the signal of the task aborts
 * with the same reason, the timer is cleared and the promise rejects with that
 * reason, or with an Error named "AbortError" and the message "This operation
 * was aborted" if the signal has no reason. If the signal is already aborted,
 * `task` is never called and the promise is rejected from the start. However
 * `timeout` ends, its abort listener is removed.
 *
 * Invalid input throws on the call, never through the promise: a `TypeError`
 * for a value of the wrong type and a `RangeError` for a value of the right
 * type that is not allowed. The checks run in this order, and the first that
 * fails is thrown: `props`, `task`, `ms` and `signal`, each one's type before
 * its value.
 *
 * @typeParam R - What `task` returns: a value or a promise, whose awaited value the promise of `timeout` resolves with.
 *
 * @param props - The task and its time limit, `{ task, ms, signal }`.
 *
 * @returns A promise that resolves with the awaited result of `task`, or
 * rejects with its error, with the `TimeoutError`, or with the signal's
 * reason.
 *
 * @throws `TypeError`
 * - `props must be an object`: `props` is missing, `null`, a primitive, an array or a function (for example the task passed in place of the props).
 * - `task must be a function`: `task` is not a function, for example a promise, `null` or missing.
 * - `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"1000"`, `null` or missing.
 * - `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null` or an `AbortController` (pass `controller.signal` instead).
 *
 * @throws `RangeError`
 * - `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
 *
 * @example
 * ```ts
 * import { timeout } from "@thainanluiz/tssuper/async";
 * import { sleep } from "@thainanluiz/tssuper/delay";
 *
 * // A task that takes 5 seconds, given 1: the promise rejects, and the task's signal aborts
 * await timeout({ task: (signal) => sleep(5000, { signal }), ms: 1000 }).catch((error) => {
 *   console.log(error.name); // => TimeoutError
 * });
 * ```
 *
 * @example
 * With {@link retry}, each attempt gets its own time limit:
 *
 * ```ts
 * import { retry, timeout, type TaskSignal } from "@thainanluiz/tssuper/async";
 *
 * // fetch resolves even on an HTTP error, so throw to have it retried
 * async function load(signal: TaskSignal) {
 *   const response = await fetch("https://example.com/data.json", { signal });
 *   if (!response.ok) throw new Error(`HTTP ${response.status}`);
 *   return response;
 * }
 *
 * // Up to 3 requests, each with 5 seconds to answer, 1 second apart
 * const response = await retry(() => timeout({ task: load, ms: 5000 }), { attempts: 3, delay: 1000 });
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/async/timeout | examples/async/timeout/}, from the basic use to the advanced ones
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async | Choosing between delay and async}
 *
 * @since 0.2.2
 */
export function timeout<R>(props: TimeoutProps<R>): Promise<Awaited<R>> {
  // Validate props before reading it: destructuring null or undefined would
  // throw the engine's own TypeError, whose text differs between engines
  if (!isProps(props)) {
    throw new TypeError(PROPS_MESSAGE);
  }

  const { task, ms, signal } = props;

  // Validate that task is a function (a promise is not: pass () => promise)
  if (typeof task !== "function") {
    throw new TypeError("task must be a function");
  }

  // Validate that ms is a positive number within the timer limit: a value of
  // the wrong type is a TypeError, a number out of range a RangeError
  if (!isValidDelay(ms)) {
    throw typeof ms === "number"
      ? new RangeError(MS_MESSAGE)
      : new TypeError(MS_MESSAGE);
  }

  // Validate that signal is an abort signal if defined (an aborted signal is
  // valid: it rejects the promise instead)
  if (signal !== undefined && !isAbortSignal(signal)) {
    throw new TypeError(SIGNAL_MESSAGE);
  }

  // Like fetch: a signal aborted before the call rejects the promise, and the
  // task is never called
  if (signal !== undefined && signal.aborted) {
    return Promise.reject(abortReason(signal));
  }

  // The signal given to the task, aborted when the time runs out or when the
  // signal option aborts
  const controller = new AbortController();

  return new Promise<Awaited<R>>((resolve, reject) => {
    let settled = false;

    // Settle the promise once, clearing the timer and removing the abort
    // listener; a result that comes later does nothing
    const finish = (outcome: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (signal !== undefined) signal.removeEventListener("abort", onAbort);
      outcome();
    };

    // Stop the task with a reason, then reject with the same value: the
    // signal of the task aborts first
    const stop = (reason: unknown) => {
      controller.abort(reason);
      finish(() => reject(reason));
    };

    const onAbort = () => stop(abortReason(signal!));

    // The timer starts before the task, so the time limit counts from the
    // call to timeout, and a sync outcome of the task clears it in finish
    const timer = setTimeout(() => {
      const error = new Error(`This operation timed out after ${ms} ms`);
      error.name = "TimeoutError";
      stop(error);
    }, ms);

    if (signal !== undefined) signal.addEventListener("abort", onAbort);

    let result: R;
    try {
      result = task(controller.signal as TaskSignal);
    } catch (error) {
      finish(() => reject(error));
      return;
    }

    // Promise.resolve adopts any thenable safely, and the handlers are
    // attached at once, so a rejection after the timeout is still handled
    Promise.resolve(result).then(
      (value) => finish(() => resolve(value)),
      (error) => finish(() => reject(error))
    );
  });
}
