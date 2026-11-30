/**
 * The options of {@link round}.
 *
 * @since 0.2.1
 */
export type RoundOptions = {
  /**
   * Number of decimal places to round to, an integer from 0 to 100 (`-0`
   * counts as `0`). Defaults to `0` when omitted or `undefined`, which rounds
   * to an integer.
   *
   * @since 0.2.1
   */
  decimalPlaces?: number | undefined;
};
