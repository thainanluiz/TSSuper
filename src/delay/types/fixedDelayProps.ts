import type { AbortSignalLike } from "../../utils/abortSignal";

/**
 * The props of {@link fixedDelay}.
 *
 * @since 0.0.10
 */
export type FixedDelayProps = {
  /** Delay in milliseconds (positive, at most 2147483647). */
  ms: number;
  /**
   * Optional time in milliseconds after which the delay resolves early
   * (positive, at most 2147483647). A value of `ms` or more has no effect.
   */
  breakAt?: number;
  /** If true, the promise resolves with the elapsed time in milliseconds. */
  returnElapsed?: boolean;
  /**
   * Optional abort signal, such as `controller.signal`. When it aborts during
   * the delay, the timers are cleared and the promise rejects with the
   * signal's reason, even if `returnElapsed` is true; when it is already
   * aborted, the promise is rejected from the start. `cancel` resolves the
   * promise instead.
   *
   * @since 0.2.0
   */
  signal?: AbortSignalLike | undefined;
};
