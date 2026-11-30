/**
 * The props of {@link formatNumber}.
 *
 * @since 0.0.7
 */
export type FormatNumberProps = {
  /** The number to be formatted. Must be finite. */
  number: number;
  /** Number of decimal places to round to (integer from 0 to 100). */
  decimalPlaces: number;
};
