/**
 * Check that a value is not `undefined`, and narrow its type to the same type
 * without `undefined`.
 *
 * @remarks
 * `null` counts as defined: `string | null | undefined` becomes
 * `string | null`, and a value of type `unknown` becomes `{} | null`. To drop
 * `null` too, use `isNonNullable`.
 *
 * Its main use is as a callback: `items.filter(isDefined)` narrows the array
 * in every version of TypeScript, while
 * `items.filter((item) => item !== undefined)` narrows it only from
 * TypeScript 5.5 on. Where you write the check yourself, `value !== undefined`
 * narrows the same way.
 *
 * It accepts any value and never throws. It narrows only to values it returns
 * `true` for, so the type in the `else` branch is right too.
 *
 * @typeParam T - The type of `value`, which the check narrows.
 *
 * @param value - The value to check, of any type.
 *
 * @returns `true` if `value` is not `undefined`, `false` if it is.
 *
 * @example
 * ```ts
 * import { isDefined } from "@thainanluiz/tssuper/is";
 *
 * const prices = [19.9, undefined, null, 5];
 * console.log(prices.filter(isDefined)); // => [19.9, null, 5]
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/is/isDefined | examples/is/isDefined/}, from the basic use to the advanced ones
 *
 * @since 0.3.2
 */
export function isDefined<T>(value: T): value is T & ({} | null) {
  return value !== undefined;
}
