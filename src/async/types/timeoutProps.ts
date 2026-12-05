import type { AbortSignalLike } from "./abortSignalLike";
import type { TaskSignal } from "./taskSignal";

/**
 * The props of {@link timeout}.
 *
 * @typeParam R - What `task` returns: a value or a promise, whose awaited value the promise of `timeout` resolves with.
 *
 * @since 0.2.2
 */
export type TimeoutProps<R> = {
  /**
   * The work to limit, called right away with a signal that aborts when the
   * time runs out (with the timeout error) or when `signal` aborts (with its
   * reason). It can return a value or a promise. A promise you already have
   * can be passed as `() => promise`, but then only the wait for it stops.
   *
   * @since 0.2.2
   */
  task: (signal: TaskSignal) => R;
  /**
   * The time limit in milliseconds, counted from the call to `timeout`: a
   * positive number up to 2147483647, fractions included, as `ms` in the
   * `delay` module.
   *
   * @since 0.2.2
   */
  ms: number;
  /**
   * Optional abort signal, such as `controller.signal`. When it aborts, the
   * signal given to `task` aborts with the same reason and the promise rejects
   * with it. `undefined` is the same as omitting it.
   *
   * @since 0.2.2
   */
  signal?: AbortSignalLike | undefined;
};
