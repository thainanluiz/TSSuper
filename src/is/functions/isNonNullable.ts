/**
 * Check that a value is neither `null` nor `undefined`, and narrow its type to
 * `NonNullable<T>`.
 *
 * @remarks
 * `string | null | undefined` becomes `string`, and a value of type `unknown`
 * becomes `{}`. To keep `null`, where it means something, use `isDefined`.
 *
 * Its main use is as a callback: `items.filter(isNonNullable)` narrows the
 * array in every version of TypeScript, while
 * `items.filter((item) => item != null)` narrows it only from TypeScript 5.5
 * on. Where you write the check yourself, `value != null` narrows the same
 * way.
 *
 * It accepts any value and never throws. It narrows only to values it returns
 * `true` for, so the type in the `else` branch is right too.
 *
 * @typeParam T - The type of `value`, which the check narrows.
 *
 * @param value - The value to check, of any type.
 *
 * @returns `true` if `value` is neither `null` nor `undefined`, `false` if it
 * is one of them.
 *
 * @example
 * ```ts
 * import { isNonNullable } from "@thainanluiz/tssuper/is";
 *
 * const names = ["Ana", null, "Bia", undefined];
 * console.log(names.filter(isNonNullable)); // => ["Ana", "Bia"]
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/is/isNonNullable | examples/is/isNonNullable/}, from the basic use to the advanced ones
 *
 * @since 0.3.2
 */
export function isNonNullable<T>(value: T): value is NonNullable<T> {
  // Two strict comparisons, not `value != null`: document.all is loosely
  // equal to null, but it is an object
  return value !== null && value !== undefined;
}
