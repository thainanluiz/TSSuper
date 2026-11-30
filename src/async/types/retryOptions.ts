import type { AbortSignalLike } from "./abortSignalLike";

/**
 * What the `delay` function of {@link RetryOptions} gets: the call that just
 * failed and its error.
 *
 * @since 0.2.2
 */
export type RetryContext = {
  /**
   * The number of the call that just failed, from 1.
   *
   * @since 0.2.2
   */
  attempt: number;
  /**
   * The error it failed with, as it was thrown or rejected.
   *
   * @since 0.2.2
   */
  error: unknown;
};

/**
 * The options of {@link retry}.
 *
 * @since 0.2.2
 */
export type RetryOptions = {
  /**
   * The number of calls in all, a positive integer up to 9007199254740991:
   * `attempts: 1` calls `fn` once, without retrying. Defaults to `3` when
   * omitted or `undefined`.
   *
   * @since 0.2.2
   */
  attempts?: number | undefined;
  /**
   * The wait before each new call, in milliseconds: a number from 0 to
   * 2147483647 (fractions are allowed), or a function that gets the
   * {@link RetryContext} of the call that failed and returns one. `0` retries
   * on the next turn of the event loop. Defaults to `0` when omitted or
   * `undefined`.
   *
   * @since 0.2.2
   */
  delay?: number | ((context: RetryContext) => number) | undefined;
  /**
   * Called with the error and the number of the call that failed, when calls
   * are left, to decide whether to retry: `false` rejects the promise with
   * that error at once, and any other value retries. Defaults to retrying on
   * every error.
   *
   * @since 0.2.2
   */
  shouldRetry?: ((error: unknown, attempt: number) => boolean) | undefined;
  /**
   * Optional abort signal, such as `controller.signal`. When it aborts, the
   * wait or the call in progress is abandoned, the signal given to `fn` aborts
   * with the same reason, and the promise rejects with it. `undefined` is the
   * same as omitting it.
   *
   * @since 0.2.2
   */
  signal?: AbortSignalLike | undefined;
};
