/**
 * The props of {@link randomInt}.
 *
 * @since 0.0.1
 */
export type RandomIntProps = {
  /**
   * Minimum value (inclusive), a safe integer from -9007199254740991 to
   * 9007199254740991. Defaults to 0 when omitted or `undefined`.
   */
  min?: number;
  /**
   * Maximum value (inclusive), a safe integer not less than `min`, with
   * `max - min` at most 9007199254740991. Defaults to 10 when omitted or
   * `undefined`.
   */
  max?: number;
};
