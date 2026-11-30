/**
 * The options of {@link clamp}.
 *
 * @since 0.2.1
 */
export type ClampOptions = {
  /**
   * Lower bound (inclusive), any number except `NaN`, including `-Infinity`
   * and `Infinity`. Defaults to `-Infinity` when omitted or `undefined`, so
   * nothing limits the value from below.
   *
   * @since 0.2.1
   */
  min?: number | undefined;
  /**
   * Upper bound (inclusive), any number except `NaN`, not less than `min`.
   * Defaults to `Infinity` when omitted or `undefined`, so nothing limits the
   * value from above.
   *
   * @since 0.2.1
   */
  max?: number | undefined;
};
