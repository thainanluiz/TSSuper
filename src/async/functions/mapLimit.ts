import { SIGNAL_MESSAGE, abortReason, isAbortSignal } from "../../utils/abortSignal";
import { PROPS_MESSAGE, isProps } from "../../utils/isProps";
import type { MapLimitProps } from "../types/mapLimitProps";
import type { TaskSignal } from "../types/taskSignal";

const CONCURRENCY_MESSAGE = "concurrency must be a positive integer (at most 9007199254740991)";

/**
 * Call `callback` with each item, at most `concurrency` calls at a time, and
 * get the results in the order of the items.
 *
 * @remarks
 * **Order.** When `mapLimit` is called, up to `concurrency` calls start right
 * away, in the order of the items. Each time a call finishes, the next item
 * starts, one microtask later, even if the call returned a plain value. The
 * results come in the order of the items, not in the order the calls finish.
 * A call that returns a thenable finishes when it settles; any other value is
 * its result as it is.
 *
 * **The first failure.** A call that throws or rejects makes the promise
 * reject at once with that error, and no other item starts. The calls already
 * in progress can't be stopped from outside, but the signal they got aborts
 * with that error, so work that uses it, such as `fetch(url, { signal })`,
 * stops too. Their later results are ignored, and their later rejections are
 * handled, so they don't become unhandled rejections.
 *
 * **The signal.** `callback` gets a signal, typed {@link TaskSignal}: the same
 * object for every call, aborted at the first failure or when the `signal`
 * option aborts, before the promise rejects. It is not aborted when every call
 * succeeds.
 *
 * **Stopping early.** If `signal` aborts, no other item starts, the signal of
 * the calls aborts with the same reason, and the promise rejects with that
 * reason, or with an Error named "AbortError" and the message "This operation
 * was aborted" if the signal has no reason. If the signal is already aborted,
 * nothing is called and the promise is rejected from the start, even for an
 * empty array. However `mapLimit` ends, its abort listener is removed.
 * `mapLimit` returns only the promise, with no `cancel` function: stop it
 * with the signal.
 *
 * **Details.**
 * - An empty array resolves with `[]` without calling anything.
 * - The results are a new array; `items` is not changed.
 * - It runs in a loop, not by recursion, so any number of items is fine:
 *   100,000 items take tens of milliseconds of overhead in Node.js.
 *
 * Invalid input throws on the call, never through the promise: a `TypeError`
 * for a value of the wrong type and a `RangeError` for a value of the right
 * type that is not allowed. The checks run in this order, and the first that
 * fails is thrown: `props`, `items`, `callback`, `concurrency` and `signal`,
 * each one's type before its value.
 *
 * @typeParam T - The type of the items.
 * @typeParam R - What `callback` returns: a value or a promise, whose awaited value goes into the results.
 *
 * @param props - The items, the work and the limit, `{ items, callback, concurrency, signal }`.
 *
 * @returns A promise that resolves with the awaited results of `callback`, in
 * the order of the items, or rejects with the first error or with the
 * signal's reason.
 *
 * @throws `TypeError`
 * - `props must be an object`: `props` is missing, `null`, a primitive, an array or a function (for example the callback passed in place of the props).
 * - `items must be an array`: `items` is not an array, for example a typed array, a `Set`, a generator (which is not read) or an object with a `length`.
 * - `callback must be a function`: `callback` is not a function, for example a promise or missing.
 * - `concurrency must be a positive integer (at most 9007199254740991)`: `concurrency` is not a number, for example `"2"` or missing.
 * - `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null` or an `AbortController` (pass `controller.signal` instead).
 *
 * @throws `RangeError`
 * - `concurrency must be a positive integer (at most 9007199254740991)`: `concurrency` is `0`, negative, a fraction, `NaN`, `Infinity` or above 9007199254740991.
 *
 * @example
 * ```ts
 * import { mapLimit } from "@thainanluiz/tssuper/async";
 *
 * // At most 2 calls at a time; the results keep the order of the items
 * const doubled = await mapLimit({ items: [1, 2, 3], concurrency: 2, callback: async (n) => n * 2 });
 * console.log(doubled); // => [2, 4, 6]
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/async/mapLimit | examples/async/mapLimit/}, from the basic use to the advanced ones
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async | Choosing between delay and async}
 *
 * @since 0.2.2
 */
export function mapLimit<T, R>(props: MapLimitProps<T, R>): Promise<Awaited<R>[]> {
  // Validate props before reading it: destructuring null or undefined would
  // throw the engine's own TypeError, whose text differs between engines
  if (!isProps(props)) {
    throw new TypeError(PROPS_MESSAGE);
  }

  const { items, callback, concurrency, signal } = props;

  // Validate that items is an array (an iterable such as a generator is
  // rejected without being read)
  if (!Array.isArray(items)) {
    throw new TypeError("items must be an array");
  }

  // Validate that callback is a function
  if (typeof callback !== "function") {
    throw new TypeError("callback must be a function");
  }

  // Validate that concurrency is a positive safe integer: a value of the
  // wrong type is a TypeError, any other number a RangeError
  if (!Number.isSafeInteger(concurrency) || concurrency <= 0) {
    throw typeof concurrency === "number"
      ? new RangeError(CONCURRENCY_MESSAGE)
      : new TypeError(CONCURRENCY_MESSAGE);
  }

  // Validate that signal is an abort signal if defined (an aborted signal is
  // valid: it rejects the promise instead)
  if (signal !== undefined && !isAbortSignal(signal)) {
    throw new TypeError(SIGNAL_MESSAGE);
  }

  // Like fetch: a signal aborted before the call rejects the promise, and
  // nothing is called, even for an empty array
  if (signal !== undefined && signal.aborted) {
    return Promise.reject(abortReason(signal));
  }

  // The length is read once; each item is read when its call starts
  const total = items.length;
  const results: Awaited<R>[] = new Array(total);
  if (total === 0) {
    return Promise.resolve(results);
  }

  // The signal given to every call, aborted at the first failure or when the
  // signal option aborts
  const controller = new AbortController();

  return new Promise<Awaited<R>[]>((resolve, reject) => {
    let started = 0;
    let finished = 0;
    let settled = false;

    // Settle the promise; every caller has checked that it isn't settled yet
    const finish = (outcome: () => void) => {
      settled = true;
      if (signal !== undefined) signal.removeEventListener("abort", onAbort);
      outcome();
    };

    // Stop the calls with a reason, then reject with the same value: their
    // signal aborts first. Later failures and aborts do nothing.
    const stop = (reason: unknown) => {
      if (settled) return;
      controller.abort(reason);
      finish(() => reject(reason));
    };

    const onAbort = () => stop(abortReason(signal!));

    // Start calls while there is room, in the order of the items. It runs in
    // a loop, and each finished call starts the next from a promise handler,
    // on a fresh stack: the stack never grows with the number of items.
    const startCalls = () => {
      while (!settled && started < total && started - finished < concurrency) {
        const index = started++;
        let result: R;
        try {
          result = callback(items[index] as T, index, controller.signal as TaskSignal);
        } catch (error) {
          stop(error);
          return;
        }
        // Promise.resolve adopts any thenable safely, and the handlers are
        // attached at once, so a rejection after the first failure is handled
        Promise.resolve(result).then((value) => {
          if (settled) return;
          results[index] = value;
          finished++;
          if (finished === total) finish(() => resolve(results));
          else startCalls();
        }, stop);
      }
    };

    if (signal !== undefined) signal.addEventListener("abort", onAbort);
    startCalls();
  });
}
