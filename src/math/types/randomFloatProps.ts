/**
 * The props of {@link randomFloat}.
 *
 * @example
 * Build the props elsewhere:
 *
 * ```ts
 * import { randomFloat, type RandomFloatProps } from "@thainanluiz/tssuper/math";
 *
 * const temperature: RandomFloatProps = { min: 18, max: 26 };
 * console.log(randomFloat(temperature)); // a number from 18 up to, but not including, 26
 * ```
 *
 * @since 0.2.1
 */
export type RandomFloatProps = {
  /**
   * Minimum value (inclusive), a finite number. Defaults to 0 when omitted or
   * `undefined`.
   *
   * @since 0.2.1
   */
  min?: number | undefined;
  /**
   * Maximum value (exclusive), a finite number not less than `min`. Defaults
   * to 1 when omitted or `undefined`.
   *
   * @since 0.2.1
   */
  max?: number | undefined;
};
