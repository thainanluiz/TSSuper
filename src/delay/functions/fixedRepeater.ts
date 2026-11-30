import type { FixedRepeaterProps } from "../types/fixedRepeaterProps";
import { isPromiseLike } from "../utils/isPromiseLike";
import { MAX_DELAY_MS, isValidDelay } from "../utils/isValidDelay";

/**
 * Call a function a fixed number of times at a fixed interval, without
 * overlapping calls.
 *
 * The first call happens `ms` after `fixedRepeater` is called, and each
 * following call starts `ms` after the previous one started. A call that takes
 * longer than `ms` delays the next one, which then starts as soon as it
 * finishes. If the callback returns a promise or another thenable (an object
 * with a `then` method), the call finishes when that promise settles, so calls
 * never overlap. If a callback promise never settles, the repeater waits
 * forever; call `cancel` to stop it.
 *
 * @param {FixedRepeaterProps} props { callback, ms, times }
 *
 * @returns {object} An object containing the promise and a cancel function.
 * The promise resolves with the number of calls made once the last call has
 * finished (including its promise). If the callback throws or its promise
 * rejects, the repetitions stop and the promise rejects with that error.
 * `cancel` stops the repetitions and resolves the promise right away with the
 * number of calls made so far, counting a call still in progress. Nothing that
 * call does afterwards changes the result: a promise it returned is not
 * awaited and is ignored even if it rejects, and an error it throws after
 * calling `cancel` is ignored.
 *
 * @throws {Error} callback must be a function
 * @throws {Error} ms must be a positive number (at most 2147483647)
 * @throws {Error} times must be a positive integer
 */
export function fixedRepeater({ callback, ms, times }: FixedRepeaterProps): {
  promise: Promise<number>;
  cancel: () => void;
} {
  // Validate that callback is a function
  if (typeof callback !== "function") {
    throw new Error("callback must be a function");
  }

  // Validate that ms is a positive number within the timer limit
  if (!isValidDelay(ms)) {
    throw new Error(`ms must be a positive number (at most ${MAX_DELAY_MS})`);
  }

  // Validate that times is a positive integer
  if (!Number.isInteger(times) || times <= 0) {
    throw new Error("times must be a positive integer");
  }

  let count = 0;
  let settled = false;
  let startedAt = 0;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let resolvePromise!: (count: number) => void;
  let rejectPromise!: (reason: unknown) => void;

  const promise = new Promise<number>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });

  // Settle the promise once; later calls (after cancel, for example) do nothing
  const settle = (outcome: () => void) => {
    if (settled) return;
    settled = true;
    clearTimeout(timeoutId);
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

  // Return the promise and a cancel function
  return {
    promise,
    cancel: () => settle(() => resolvePromise(count)),
  };
}
