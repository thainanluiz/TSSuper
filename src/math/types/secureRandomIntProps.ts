/**
 * The props of {@link secureRandomInt}: the same as those of
 * {@link randomInt}.
 *
 * @since 0.2.1
 */
export type SecureRandomIntProps = {
  /**
   * Minimum value (inclusive), a safe integer from -9007199254740991 to
   * 9007199254740991. Defaults to 0 when omitted or `undefined`.
   *
   * @since 0.2.1
   */
  min?: number | undefined;
  /**
   * Maximum value (inclusive), a safe integer not less than `min`, with
   * `max - min` at most 9007199254740991. Defaults to 10 when omitted or
   * `undefined`.
   *
   * @since 0.2.1
   */
  max?: number | undefined;
};
