import type { AbortSignalLike } from "./abortSignalLike";

/**
 * The props of {@link throttle}. There is no `maxWait`: a waiting call never
 * waits more than `ms`.
 *
 * @typeParam A - The types of the arguments of `callback`, as a tuple. The function that `throttle` returns takes the same.
 * @typeParam T - The type of the `this` of `callback`. The function that `throttle` returns takes the same.
 *
 * @since 0.3.1
 */
export type ThrottleProps<A extends unknown[], T = unknown> = {
  /**
   * The function to run less often. It runs with the `this` and the arguments
   * of the call that runs, and what it returns is ignored, even a promise.
   *
   * @since 0.3.1
   */
  callback: (this: T, ...args: A) => unknown;
  /**
   * The shortest time between two runs, in milliseconds: every run opens a
   * window of `ms`. A positive number up to 2147483647, fractions included,
   * as `ms` in the `delay` module.
   *
   * @since 0.3.1
   */
  ms: number;
  /**
   * Run a call that comes when no window is open at once, inside the call.
   * With `false`, that call opens a window without running and runs at its
   * end. Defaults to `true` when omitted or `undefined`.
   *
   * @since 0.3.1
   */
  leading?: boolean | undefined;
  /**
   * Run the last call that came within a window when the window ends. With
   * `false`, the calls that come within a window are dropped. Defaults to
   * `true` when omitted or `undefined`. `leading` and `trailing` can't both be
   * `false`.
   *
   * @since 0.3.1
   */
  trailing?: boolean | undefined;
  /**
   * Optional abort signal, such as `controller.signal`. When it aborts, the
   * waiting call is dropped and the function never runs `callback` again.
   * `undefined` is the same as omitting it.
   *
   * @since 0.3.1
   */
  signal?: AbortSignalLike | undefined;
};
