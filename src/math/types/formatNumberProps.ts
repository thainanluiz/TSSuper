/**
 * The props of {@link formatNumber}.
 *
 * @since 0.0.7
 */
export type FormatNumberProps = {
  /** The number to round, a finite number. */
  number: number;
  /** Number of decimal places to round to, an integer from 0 to 100 (`-0` counts as `0`). */
  decimalPlaces: number;
};
