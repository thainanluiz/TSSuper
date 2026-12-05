/**
 * The function that {@link throttle} returns: call it instead of `callback`,
 * with the same `this` and arguments. It returns `undefined`.
 *
 * @remarks
 * It has the same shape as {@link DebouncedFunction}, so one can stand for
 * the other.
 *
 * @typeParam A - The types of the arguments of `callback`, as a tuple.
 * @typeParam T - The type of the `this` of `callback`.
 *
 * @since 0.3.1
 */
export type ThrottledFunction<A extends unknown[], T = unknown> = {
  /**
   * Runs `callback` at once when no window is open (on the leading edge), or
   * at the end of the window (on the trailing edge), with the `this` and the
   * arguments of the last call. Returns `undefined`.
   *
   * @since 0.3.1
   */
  (this: T, ...args: A): void;
  /**
   * Drops the waiting call, clears the timer and closes the window. The next
   * call starts afresh, as the first one did.
   *
   * @since 0.3.1
   */
  cancel(): void;
  /**
   * Runs the waiting call now, if there is one, and the next window counts
   * from that run. With no call waiting, it does nothing.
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
