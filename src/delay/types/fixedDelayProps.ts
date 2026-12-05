import type { AbortSignalLike } from "./abortSignalLike";

/**
 * The props of {@link fixedDelay}.
 *
 * @remarks
 * A value typed as `FixedDelayProps` makes the `promise` of `fixedDelay` a
 * `Promise<number | void>`, because its `returnElapsed` is only known at run
 * time.
 *
 * @example
 * ```ts
 * import { fixedDelay, type FixedDelayProps } from "@thainanluiz/tssuper/delay";
 *
 * // Typed as FixedDelayProps, the promise is Promise<number | void>
 * const props: FixedDelayProps = { ms: 100, returnElapsed: true };
 * const elapsed = await fixedDelay(props).promise;
 * console.log(typeof elapsed); // => number
 * ```
 *
 * @since 0.0.10
 */
export type FixedDelayProps = {
  /**
   * Delay in milliseconds (positive, at most 2147483647).
   *
   * @since 0.0.10
   */
  ms: number;
  /**
   * Optional time in milliseconds after which the delay resolves early
   * (positive, at most 2147483647). A value of `ms` or more has no effect.
   * `undefined` is the same as omitting it.
   *
   * @since 0.0.10
   */
  breakAt?: number;
  /**
   * If `true`, the promise resolves with the elapsed time in milliseconds.
   * Defaults to `false` when omitted or `undefined`.
   *
   * @since 0.0.10
   */
  returnElapsed?: boolean;
  /**
   * Optional abort signal, such as `controller.signal`. When it aborts during
   * the delay, the timers are cleared and the promise rejects with the
   * signal's reason, even if `returnElapsed` is true; when it is already
   * aborted, the promise is rejected from the start. `cancel` resolves the
   * promise instead. `undefined` is the same as omitting it.
   *
   * @since 0.2.0
   */
  signal?: AbortSignalLike | undefined;
};
