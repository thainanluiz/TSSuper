import type { ThrottleProps } from "../types/throttleProps";
import type { ThrottledFunction } from "../types/throttledFunction";
import { checkLimitProps } from "../utils/checkLimitProps";

/**
 * Make a function that runs `callback` at most once every `ms` milliseconds,
 * with the `this` and the arguments of the last call.
 *
 * @remarks
 * **Calls.** Call the returned function instead of `callback`: it takes the
 * same `this` and arguments, which it passes on without checking them, and
 * returns `undefined`. Every run opens a window of `ms`: the calls that come
 * within it wait, and at its end the last of them runs, on the trailing edge,
 * and opens another window. When no call is waiting, the window closes, and
 * the next call runs at once, on the leading edge. So a burst that goes on
 * runs `callback` exactly every `ms`, and two runs are never less than `ms`
 * apart, unless `cancel()` starts afresh or `flush()` runs one early.
 *
 * **Leading and trailing.** With `leading: false`, a call that comes when no
 * window is open opens one without running, and runs at its end. With
 * `trailing: false`, the calls that come within a window are dropped. With
 * both on, a call that comes alone runs once, at once. `leading` and
 * `trailing` can't both be `false`. There is no `maxWait`: a waiting call
 * never waits more than `ms`.
 *
 * **Methods.** `cancel()` drops the waiting call and closes the window; the
 * next call starts afresh, as the first one did. `flush()` runs the waiting
 * call now, if there is one, and the next window counts from that run; with
 * no call waiting, it does nothing. `pending()` returns `true` when a call is
 * waiting to run, that is, when `flush()` would run `callback`.
 *
 * **Time.** It is measured with `Date.now()`. A call that comes after the
 * window is over, while its timer could not fire (in a long synchronous
 * loop), gets what the timer would have done: the waiting call runs at once,
 * inside the call, with the arguments of this last call; if no call was
 * waiting, the call runs at once with `leading`, or opens a new window
 * without `leading`. If the system clock jumps, the waiting call runs at the
 * end of the current window, never later. A waiting call keeps a Node.js
 * process running until it runs, as any timer does.
 *
 * **Errors.** A call that runs at once, on the leading edge or through
 * `flush()`, throws the error of `callback` to the code that called it. A
 * delayed call runs from a timer, so its error becomes an uncaught
 * exception, which stops a Node.js process by default. A promise returned by
 * `callback` is never awaited, not even on the leading edge, so if it
 * rejects, the rejection is unhandled. Handle errors inside `callback`, with
 * `try`/`catch` or `.catch`. The state is updated before `callback` runs, so
 * after an error the next call works as usual, and `callback` can call the
 * function again: that call waits for the window the run opened.
 *
 * **Stopping early.** Aborting `signal` drops the waiting call without
 * running it and turns the function off for good: calling it, `flush()` and
 * `cancel()` do nothing, and `pending()` returns `false`. With a signal that
 * is already aborted, `throttle` doesn't throw: it returns a function that
 * never runs `callback`. The function adds one `abort` listener when it is
 * created and removes it only when the signal aborts, so functions created on
 * a long-lived signal add up listeners.
 *
 * Invalid props throw when `throttle` is called: a `TypeError` for a value of
 * the wrong type and a `RangeError` for a value of the right type that is not
 * allowed. The checks run in this order, and the first that fails is thrown:
 * `props`, `callback`, `ms`, `leading`, `trailing` and `signal`, each one's
 * type before its value, and last `leading` with `trailing`.
 *
 * @typeParam A - The types of the arguments of `callback`, as a tuple. The returned function takes the same.
 * @typeParam T - The type of the `this` of `callback`. The returned function takes the same.
 *
 * @param props - The function to run and its timing, `{ callback, ms, leading, trailing, signal }`.
 *
 * @returns The function to call instead of `callback`, with the methods
 * `cancel()`, `flush()` and `pending()`. It returns `undefined`.
 *
 * @throws `TypeError`
 * - `props must be an object`: `props` is missing, `null`, a primitive, an array or a function (for example a callback passed in place of the props).
 * - `callback must be a function`: `callback` is not a function, for example `undefined` or a promise.
 * - `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"100"`, `null` or missing.
 * - `leading must be a boolean if defined`: `leading` is defined but is not a boolean, for example `null`, `"true"` or `1`.
 * - `trailing must be a boolean if defined`: `trailing` is defined but is not a boolean, for example `null`, `"true"` or `1`.
 * - `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null` or an `AbortController` (pass `controller.signal` instead).
 *
 * @throws `RangeError`
 * - `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
 * - `leading and trailing must not both be false`: `leading` and `trailing` are both `false`, so `callback` would never run.
 *
 * @example
 * ```ts
 * import { throttle } from "@thainanluiz/tssuper/async";
 * import { sleep } from "@thainanluiz/tssuper/delay";
 *
 * const runs: number[] = [];
 * const save = throttle({ callback: (n: number) => runs.push(n), ms: 300 });
 * for (let n = 1; n <= 5; n++) save(n); // the first runs at once, the last 300 ms later
 * await sleep(300);
 * console.log(runs); // => [1, 5]
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/async/throttle | examples/async/throttle/}, from the basic use to the advanced ones
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-debounce-and-throttle | Choosing between debounce and throttle}
 *
 * @since 0.3.1
 */
export function throttle<A extends unknown[], T = unknown>(
  props: ThrottleProps<A, T>
): ThrottledFunction<A, T> {
  const { callback, ms, leading, trailing, signal } = checkLimitProps(props, true);

  // The call waiting to run: its arguments (undefined when none waits) and its
  // this; the start of the open window; its timer (undefined when closed)
  let lastArgs: A | undefined;
  let lastThis: T | undefined;
  let start = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  // Read on every call and before every run: a listener added before ours
  // can call the function while the signal aborts, before ours has run
  const aborted = () => signal !== undefined && signal.aborted;

  const cancel = () => {
    clearTimeout(timer);
    lastArgs = lastThis = timer = undefined;
  };

  // Open a window of ms at this time, without running
  const open = (time: number) => {
    start = time;
    clearTimeout(timer);
    timer = setTimeout(expired, ms);
  };

  // Run the waiting call and open the window that follows it. The state is
  // updated first, so an error thrown by callback, or a call it makes to the
  // function, finds it consistent
  const run = (time: number) => {
    const args = lastArgs as A;
    const self = lastThis as T;
    lastArgs = lastThis = undefined;
    open(time);
    if (aborted()) return cancel();
    callback.apply(self, args);
  };

  // The end of the window: run the waiting call if trailing allows it, or
  // close the window. If the clock says it is early, wait for the rest; a
  // window that starts later than now (the clock moved back) is over
  const expired = () => {
    const time = Date.now();
    const since = time - start;
    if (since >= 0 && since < ms) {
      timer = setTimeout(expired, ms - since);
      return;
    }
    if (trailing && lastArgs !== undefined) return run(time);
    lastArgs = lastThis = timer = undefined;
  };

  const throttled = function (this: T, ...args: A): void {
    if (aborted()) return;
    const time = Date.now();
    const waiting = lastArgs !== undefined;
    lastArgs = args;
    lastThis = this;

    // No window open: run at once with leading, or open one without running
    if (timer === undefined) {
      if (leading) return run(time);
      return open(time);
    }

    // The window is over but its timer could not fire (a busy loop, or the
    // clock moved back): do what the timer would have done, then this call
    const since = time - start;
    if (since >= ms || since < 0) {
      if (leading || (trailing && waiting)) return run(time);
      open(time);
    }
  };

  const pending = () => timer !== undefined && trailing && lastArgs !== undefined;

  throttled.cancel = cancel;
  throttled.flush = () => {
    if (pending()) run(Date.now());
  };
  throttled.pending = pending;

  // The listener stays until the signal aborts: aborting drops the waiting
  // call, and aborted() keeps the function off from then on
  if (signal !== undefined && !signal.aborted) {
    const onAbort = () => {
      signal.removeEventListener("abort", onAbort);
      cancel();
    };
    signal.addEventListener("abort", onAbort);
  }

  return throttled;
}
