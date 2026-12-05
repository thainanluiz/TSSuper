import type { AbortSignalLike } from "./abortSignalLike";

/**
 * The props of {@link debounce}.
 *
 * @typeParam A - The types of the arguments of `callback`, as a tuple. The function that `debounce` returns takes the same.
 * @typeParam T - The type of the `this` of `callback`. The function that `debounce` returns takes the same.
 *
 * @since 0.3.1
 */
export type DebounceProps<A extends unknown[], T = unknown> = {
  /**
   * The function to run less often. It runs with the `this` and the arguments
   * of the last call, and what it returns is ignored, even a promise.
   *
   * @since 0.3.1
   */
  callback: (this: T, ...args: A) => unknown;
  /**
   * The pause in milliseconds that ends a burst of calls: `callback` runs once
   * `ms` pass without a call. A positive number up to 2147483647, fractions
   * included, as `ms` in the `delay` module.
   *
   * @since 0.3.1
   */
  ms: number;
  /**
   * Run the first call of a burst at once, inside the call. A burst starts
   * when `ms` have passed since the previous call or, with `maxWait`, when a
   * call comes `maxWait` or more after the last run and no wait is open.
   * Defaults to `false` when omitted or `undefined`.
   *
   * @since 0.3.1
   */
  leading?: boolean | undefined;
  /**
   * Run the waiting call when the burst ends, with the `this` and the
   * arguments of the last call. With `false`, the calls that come while the
   * function waits are dropped. Defaults to `true` when omitted or
   * `undefined`. `leading` and `trailing` can't both be `false`.
   *
   * @since 0.3.1
   */
  trailing?: boolean | undefined;
  /**
   * The longest a call can wait, in milliseconds: in a burst that never
   * stops, the waiting call runs as soon as `maxWait` have passed since the
   * last run, or since the burst started if nothing has run in it yet. A
   * positive number up to 2147483647, and not less than `ms`.
   * Without it, or with `undefined`, a burst that never stops never runs on
   * the trailing edge.
   *
   * @since 0.3.1
   */
  maxWait?: number | undefined;
  /**
   * Optional abort signal, such as `controller.signal`. When it aborts, the
   * waiting call is dropped and the function never runs `callback` again.
   * `undefined` is the same as omitting it.
   *
   * @since 0.3.1
   */
  signal?: AbortSignalLike | undefined;
};
