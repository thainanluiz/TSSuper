/**
 * Check that a value is an array, as `Array.isArray` does, and narrow its type
 * better than it does.
 *
 * @remarks
 * It returns `true` for an array, also one from another realm, such as an
 * iframe, and `false` for anything else, typed arrays such as a `Uint8Array`
 * included.
 *
 * **Types.** A value of type `unknown` becomes `unknown[]`, not the `any[]` of
 * `Array.isArray`, so TypeScript still checks what you do with the items. From
 * a union, it keeps the array types, `readonly` ones included, and takes out
 * the rest: `string | readonly string[]` becomes `readonly string[]`, and
 * `string` in the `else` branch, where `Array.isArray` leaves the whole union.
 * A value of type `any` stays `any`.
 *
 * It accepts any value and never throws: for a revoked proxy, where
 * `Array.isArray` throws a `TypeError`, it returns `false`.
 *
 * @typeParam T - The type of `value`, which the check narrows.
 *
 * @param value - The value to check, of any type.
 *
 * @returns `true` if `value` is an array, `false` otherwise.
 *
 * @example
 * ```ts
 * import { isArray } from "@thainanluiz/tssuper/is";
 *
 * const tags: unknown = JSON.parse('["news", "sports"]');
 * if (isArray(tags)) console.log(tags.length); // => 2
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/is/isArray | examples/is/isArray/}, from the basic use to the advanced ones
 *
 * @since 0.3.2
 */
export function isArray<T>(
  value: T
): value is unknown extends T
  ? T & unknown[]
  : [Extract<T, readonly unknown[]>] extends [never]
    ? T & unknown[]
    : Extract<T, readonly unknown[]> {
  // Array.isArray throws a TypeError for a revoked proxy; a guard answers false
  try {
    return Array.isArray(value);
  } catch {
    return false;
  }
}
