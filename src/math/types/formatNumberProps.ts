/**
 * The props of {@link formatNumber}.
 *
 * @deprecated Use {@link round} with {@link RoundOptions} instead:
 * `round(number, { decimalPlaces })`. This type won't be removed before 1.0.0.
 *
 * @since 0.0.7
 */
export type FormatNumberProps = {
  /**
   * The number to round, a finite number.
   *
   * @since 0.0.7
   */
  number: number;
  /**
   * Number of decimal places to round to, an integer from 0 to 100 (`-0` counts as `0`).
   *
   * @since 0.0.7
   */
  decimalPlaces: number;
};
