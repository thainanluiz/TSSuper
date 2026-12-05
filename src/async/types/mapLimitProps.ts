import type { AbortSignalLike } from "./abortSignalLike";
import type { TaskSignal } from "./taskSignal";

/**
 * The props of {@link mapLimit}.
 *
 * @typeParam T - The type of the items.
 * @typeParam R - What `callback` returns: a value or a promise, whose awaited value goes into the results.
 *
 * @since 0.2.2
 */
export type MapLimitProps<T, R> = {
  /**
   * The items to map, an array. Typed arrays, sets and other iterables are
   * not accepted: spread them into an array first, as in `[...set]`. Its
   * `length` is read once, when `mapLimit` is called, and each item when its
   * call starts; a hole of a sparse array is passed as `undefined`.
   *
   * @since 0.2.2
   */
  items: readonly T[];
  /**
   * Called with each item, its index and a signal, at most `concurrency` at a
   * time. The signal is the same for every call: it aborts at the first
   * failure (with that error) or when `signal` aborts (with its reason). It
   * can return a value or a promise.
   *
   * @since 0.2.2
   */
  callback: (item: T, index: number, signal: TaskSignal) => R;
  /**
   * The most calls in progress at a time, a positive integer up to
   * 9007199254740991. There is no "no limit" value: pass
   * `Math.max(items.length, 1)`, since `0` is rejected even for an empty array.
   *
   * @since 0.2.2
   */
  concurrency: number;
  /**
   * Optional abort signal, such as `controller.signal`. When it aborts, no
   * other call starts, the signal given to `callback` aborts with the same
   * reason, and the promise rejects with it. `undefined` is the same as
   * omitting it.
   *
   * @since 0.2.2
   */
  signal?: AbortSignalLike | undefined;
};
