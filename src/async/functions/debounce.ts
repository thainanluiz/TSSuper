import type { DebounceProps } from "../types/debounceProps";
import type { DebouncedFunction } from "../types/debouncedFunction";
import { checkLimitProps } from "../utils/checkLimitProps";

/**
 * Make a function that runs `callback` once the calls stop for `ms`
 * milliseconds, with the `this` and the arguments of the last call.
 *
 * @remarks
 * **Calls.** Call the returned function instead of `callback`: it takes the
 * same `this` and arguments, which it passes on without checking them, and
 * returns `undefined`, even when `callback` runs at once. Each call starts
 * the wait again, and when `ms` pass without a call, the last call runs, on
 * the trailing edge. Only the last call runs: the arguments of the others are
 * dropped.
 *
 * **Leading and trailing.** With `leading: true`, the first call of a burst
 * runs at once, inside the call, and a burst starts when `ms` have passed
 * since the previous call. With `maxWait`, a call that comes `maxWait` or more
 * after the last run, when no wait is open, also starts a burst, so with
 * `trailing: false` a burst that goes on runs on the leading edge about every
 * `maxWait` milliseconds. With both `leading` and `trailing`, a call that
 * comes alone runs once, at once: the run at the end happens only if another
 * call came in the meantime. With `trailing: false`, the calls that come
 * while the function waits are dropped. `leading` and `trailing` can't both be
 * `false`.
 *
 * **maxWait.** A burst that never stops never ends, so without `maxWait` it
 * never runs on the trailing edge. With `maxWait`, the waiting call runs as
 * soon as `ms` have passed since the last call or `maxWait` since the last
 * run, or since the burst started if nothing has run in it yet, so a burst
 * that goes on runs at least every `maxWait` milliseconds.
 *
 * **Methods.** `cancel()` drops the waiting call; the next call starts
 * afresh, as the first one did. `flush()` runs the waiting call now, if there
 * is one, and ends the wait; with `trailing: false`, it drops the waiting call
 * instead. The burst goes on after `flush()`: a call that comes within `ms` of
 * the previous one waits, instead of running on the leading edge, while after
 * `cancel()` it starts afresh. `pending()` returns `true` when a call is
 * waiting to run, that is, when `flush()` would run `callback`.
 *
 * **Time.** It is measured with `Date.now()`. With `maxWait`, a call that
 * comes after the time is up runs at once, inside the call, so `callback`
 * still runs on time in a long synchronous loop, where no timer can fire. If
 * the system clock jumps, the waiting call runs at the end of the current
 * wait, never later. A waiting call keeps a Node.js process running until it
 * runs, as any timer does.
 *
 * **Errors.** A call that runs at once, on the leading edge or through
 * `flush()`, throws the error of `callback` to the code that called it. A
 * delayed call runs from a timer, so its error becomes an uncaught
 * exception, which stops a Node.js process by default. A promise returned by
 * `callback` is never awaited, not even on the leading edge, so if it
 * rejects, the rejection is unhandled. Handle errors inside `callback`, with
 * `try`/`catch` or `.catch`. The state is updated before `callback` runs, so
 * after an error the next call works as usual, and `callback` can call the
 * function again: that counts as a new call.
 *
 * **Stopping early.** Aborting `signal` drops the waiting call without
 * running it and turns the function off for good: calling it, `flush()` and
 * `cancel()` do nothing, and `pending()` returns `false`. With a signal that
 * is already aborted, `debounce` doesn't throw: it returns a function that
 * never runs `callback`. The function adds one `abort` listener when it is
 * created and removes it only when the signal aborts, so functions created on
 * a long-lived signal add up listeners.
 *
 * Invalid props throw when `debounce` is called: a `TypeError` for a value of
 * the wrong type and a `RangeError` for a value of the right type that is not
 * allowed. The checks run in this order, and the first that fails is thrown:
 * `props`, `callback`, `ms`, `leading`, `trailing`, `maxWait` and `signal`,
 * each one's type before its value, then `maxWait` against `ms` and last
 * `leading` with `trailing`.
 *
 * @typeParam A - The types of the arguments of `callback`, as a tuple. The returned function takes the same.
 * @typeParam T - The type of the `this` of `callback`. The returned function takes the same.
 *
 * @param props - The function to run and its timing, `{ callback, ms, leading, trailing, maxWait, signal }`.
 *
 * @returns The function to call instead of `callback`, with the methods
 * `cancel()`, `flush()` and `pending()`. It returns `undefined`.
 *
 * @throws `TypeError`
 * - `props must be an object`: `props` is missing, `null`, a primitive, an array or a function (for example a callback passed in place of the props).
 * - `callback must be a function`: `callback` is not a function, for example `undefined` or a promise.
 * - `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"300"`, `null` or missing.
 * - `leading must be a boolean if defined`: `leading` is defined but is not a boolean, for example `null`, `"true"` or `1`.
 * - `trailing must be a boolean if defined`: `trailing` is defined but is not a boolean, for example `null`, `"true"` or `1`.
 * - `maxWait must be a positive number if defined (at most 2147483647)`: `maxWait` is defined but is not a number, for example `"500"` or `null`.
 * - `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null` or an `AbortController` (pass `controller.signal` instead).
 *
 * @throws `RangeError`
 * - `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
 * - `maxWait must be a positive number if defined (at most 2147483647)`: `maxWait` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
 * - `maxWait must be greater than or equal to ms`: `maxWait` is less than `ms`.
 * - `leading and trailing must not both be false`: `leading` and `trailing` are both `false`, so `callback` would never run.
 *
 * @example
 * ```ts
 * import { debounce } from "@thainanluiz/tssuper/async";
 * import { sleep } from "@thainanluiz/tssuper/delay";
 *
 * const texts: string[] = [];
 * const search = debounce({ callback: (text: string) => texts.push(text), ms: 300 });
 * search("t");
 * search("ts");
 * search("tss"); // three calls in a row: one run, 300 ms after the last, with its argument
 * await sleep(300);
 * console.log(texts); // => ["tss"]
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/async/debounce | examples/async/debounce/}, from the basic use to the advanced ones
 * @see {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-debounce-and-throttle | Choosing between debounce and throttle}
 *
 * @since 0.3.1
 */
export function debounce<A extends unknown[], T = unknown>(
  props: DebounceProps<A, T>
): DebouncedFunction<A, T> {
  const { callback, ms, leading, trailing, maxWait, signal } = checkLimitProps(props, false);

  // The call waiting to run: its arguments (undefined when none waits) and its
  // this; the time of the last call and of the last run; the one timer
  let lastArgs: A | undefined;
  let lastThis: T | undefined;
  let lastCallTime: number | undefined;
  let lastRunTime = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  // Read on every call and before every run: a listener added before ours
  // can call the function while the signal aborts, before ours has run
  const aborted = () => signal !== undefined && signal.aborted;

  const cancel = () => {
    clearTimeout(timer);
    lastRunTime = 0;
    lastArgs = lastThis = lastCallTime = timer = undefined;
  };

  // Run the waiting call. The state is updated first, so an error thrown by
  // callback, or a call it makes to the function, finds it consistent
  const run = (time: number) => {
    const args = lastArgs as A;
    const self = lastThis as T;
    lastArgs = lastThis = undefined;
    lastRunTime = time;
    if (aborted()) return cancel();
    callback.apply(self, args);
  };

  // Whether the waiting call may run at this time: no call before, ms since
  // the last call, the clock moved back, or maxWait since the last run
  const due = (time: number) => {
    if (lastCallTime === undefined) return true;
    const sinceCall = time - lastCallTime;
    return sinceCall >= ms || sinceCall < 0 || (maxWait !== undefined && time - lastRunTime >= maxWait);
  };

  // The time left until due() holds, from 1 to ms: ms after the last call,
  // or maxWait after the last run if that comes first
  const remaining = (time: number) => {
    const wait = ms - (time - lastCallTime!);
    return maxWait === undefined ? wait : Math.min(wait, maxWait - (time - lastRunTime));
  };

  // The end of the wait: run the waiting call if trailing allows it
  const end = (time: number) => {
    timer = undefined;
    if (trailing && lastArgs !== undefined) run(time);
    else lastArgs = lastThis = undefined;
  };

  // The timer fires when due() should hold; if the clock says it is early
  // (calls came in the meantime, or the clock moved), wait for the rest
  const expired = () => {
    const time = Date.now();
    if (due(time)) return end(time);
    timer = setTimeout(expired, remaining(time));
  };

  const debounced = function (this: T, ...args: A): void {
    if (aborted()) return;
    const time = Date.now();
    const isDue = due(time);
    lastArgs = args;
    lastThis = this;
    lastCallTime = time;

    if (isDue) {
      // A new burst: start the wait, and run at once with leading
      if (timer === undefined) {
        lastRunTime = time;
        timer = setTimeout(expired, ms);
        if (leading) run(time);
        return;
      }
      // maxWait is up while the timer could not fire (a busy loop): run now
      if (maxWait !== undefined) {
        clearTimeout(timer);
        timer = setTimeout(expired, ms);
        return run(time);
      }
    }

    // A wait that opens without a run (after flush, or after the end of a
    // wait triggered by maxWait) ends when due() holds, not ms later
    if (timer === undefined) timer = setTimeout(expired, remaining(time));
  };

  const pending = () => timer !== undefined && trailing && lastArgs !== undefined;

  debounced.cancel = cancel;
  debounced.flush = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    end(Date.now());
  };
  debounced.pending = pending;

  // The listener stays until the signal aborts: aborting drops the waiting
  // call, and aborted() keeps the function off from then on
  if (signal !== undefined && !signal.aborted) {
    const onAbort = () => {
      signal.removeEventListener("abort", onAbort);
      cancel();
    };
    signal.addEventListener("abort", onAbort);
  }

  return debounced;
}
