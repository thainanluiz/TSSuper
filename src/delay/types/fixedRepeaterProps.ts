import type { AbortSignalLike } from "./abortSignalLike";

/**
 * The props of {@link fixedRepeater}.
 *
 * @since 0.0.12
 */
export type FixedRepeaterProps = {
  /**
   * Function called on every repetition. It can be async: if it returns a
   * promise or another thenable (an object with a `then` method), the next
   * call starts `ms` after this one started or as soon as that promise
   * settles, whichever is later, so calls never overlap. If the callback
   * throws or its promise rejects, the repetitions stop and the returned
   * promise rejects with that error. It is called with no arguments, and what
   * it returns, or what its promise resolves with, is ignored.
   *
   * @since 0.0.12
   */
  callback: () => unknown;
  /**
   * Time in milliseconds from the start of one call to the start of the next
   * (positive, at most 2147483647). The first call happens `ms` after
   * `fixedRepeater` is called. A call that takes longer than `ms`, including
   * its promise, delays the next one until it finishes.
   *
   * @since 0.0.12
   */
  ms: number;
  /**
   * Number of times the callback is called (positive integer, at most 9007199254740991).
   *
   * @since 0.0.12
   */
  times: number;
  /**
   * Optional abort signal, such as `controller.signal`. When it aborts, the
   * repetitions stop and the promise rejects right away with the signal's
   * reason, even while a callback promise is pending, which is then ignored;
   * when it is already aborted, the callback is never called and the promise
   * is rejected from the start. `cancel` resolves the promise with the number
   * of calls made instead. `undefined` is the same as omitting it.
   *
   * @since 0.2.0
   */
  signal?: AbortSignalLike | undefined;
};
