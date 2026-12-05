/**
 * Check that a value is a plain object, such as one made by an object literal,
 * `JSON.parse` or `Object.create(null)`, and narrow its type to an object
 * whose properties are `unknown`.
 *
 * @remarks
 * Precisely, a plain object is an object whose prototype is `null` or has no
 * prototype itself, and that has no `Symbol.toStringTag` and no
 * `Symbol.iterator`, own or inherited. So a plain object from another realm,
 * such as an iframe or a `vm` context, counts. It returns `false` for arrays,
 * dates, maps, sets, errors, promises, functions, class instances, objects
 * made by `Object.create` from another object, `Math`, `JSON`, `arguments`
 * and module namespaces. It decides by the prototype, not by the
 * `constructor` property, and runs no getter.
 *
 * **Types.** A value of type `unknown` becomes `Record<PropertyKey, unknown>`,
 * whose properties are `unknown` until you check them. From a union, it keeps
 * the object types with their properties and takes out the primitives:
 * `Settings | string` becomes `Settings & Record<PropertyKey, unknown>`. An
 * object type stays in the `else` branch too, since a value of that type may
 * be a class instance, which is not plain.
 *
 * It accepts any value and never throws: for a revoked proxy, or a proxy whose
 * `getPrototypeOf` or `has` trap throws, it returns `false`.
 *
 * @typeParam T - The type of `value`, which the check narrows.
 *
 * @param value - The value to check, of any type.
 *
 * @returns `true` if `value` is a plain object, `false` otherwise.
 *
 * @example
 * ```ts
 * import { isPlainObject } from "@thainanluiz/tssuper/is";
 *
 * console.log(isPlainObject(JSON.parse('{ "id": 1 }'))); // => true
 * console.log(isPlainObject(new Date())); // => false
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/is/isPlainObject | examples/is/isPlainObject/}, from the basic use to the advanced ones
 *
 * @since 0.3.2
 */
export function isPlainObject<T>(
  value: T
): value is unknown extends T
  ? T & Record<PropertyKey, unknown>
  : [Extract<T, object>] extends [never]
    ? T & Record<PropertyKey, unknown>
    : Extract<T, object> & Record<PropertyKey, unknown> {
  if (typeof value !== "object" || value === null) return false;
  // A revoked proxy, or a getPrototypeOf or has trap that throws, makes these
  // throw; a guard answers false. Only those two traps run: no getter
  try {
    // The prototype of Object.prototype, in any realm, is null
    const prototype: unknown = Object.getPrototypeOf(value);
    return (
      (prototype === null || Object.getPrototypeOf(prototype) === null) &&
      !(Symbol.toStringTag in value) &&
      !(Symbol.iterator in value)
    );
  } catch {
    return false;
  }
}
