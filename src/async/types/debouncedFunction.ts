/**
 * The function that {@link debounce} returns: call it instead of `callback`,
 * with the same `this` and arguments. It returns `undefined`.
 *
 * @remarks
 * It has the same shape as {@link ThrottledFunction}, so one can stand for
 * the other.
 *
 * @typeParam A - The types of the arguments of `callback`, as a tuple.
 * @typeParam T - The type of the `this` of `callback`.
 *
 * @since 0.3.1
 */
export type DebouncedFunction<A extends unknown[], T = unknown> = {
  /**
   * Runs `callback` at once (on the leading edge) or after a pause of `ms`
   * (on the trailing edge), with the `this` and the arguments of the last
   * call. Returns `undefined`.
   *
   * @since 0.3.1
   */
  (this: T, ...args: A): void;
  /**
   * Drops the waiting call and clears the timer. The next call starts afresh,
   * as the first one did.
   *
   * @since 0.3.1
   */
  cancel(): void;
  /**
   * Runs the waiting call now, if there is one, and ends the wait. With
   * `trailing: false`, it drops the waiting call instead. The burst goes on:
   * a call that comes within `ms` of the previous one waits, instead of
   * running on the leading edge. Use `cancel()` to start afresh.
   *
   * @since 0.3.1
   */
  flush(): void;
  /**
   * Returns `true` when a call is waiting to run, that is, when `flush()`
   * would run `callback`.
   *
   * @since 0.3.1
   */
  pending(): boolean;
};
