/**
 * Type guards, which check a value of unknown type and tell TypeScript what it
 * is, and an assertion, which throws when a check fails: {@link isDefined},
 * {@link isNonNullable}, {@link isArray}, {@link isPlainObject} and
 * {@link assert}.
 *
 * Import them by name from `@thainanluiz/tssuper/is`, added in 0.3.2, or use
 * the `is` namespace of the package root, where the names keep their prefix:
 * `is.isDefined`, `is.assert`.
 *
 * ## Narrowing
 *
 * A guard returns `true` or `false`, and when it returns `true`, TypeScript
 * narrows the type of the value it checked: inside `if (isArray(value)) { … }`,
 * `value` is an array. A guard narrows only to values it returns `true` for,
 * so the type in the `else` branch is right too. The guards accept any value
 * and never throw, not even for a revoked proxy.
 *
 * `assert(value, message?)` throws an `Error` named `AssertionError` when
 * `value` is falsy. Its return type, `asserts value`, narrows the expression
 * you pass for the rest of the scope. TypeScript narrows only through a
 * declared name: taken out of a namespace, as in `const { assert } = is`, the
 * call fails to compile with error TS2775. See
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#type-guards-and-assert | Type guards and assert}.
 *
 * ## Why so few guards
 *
 * The module has a guard only where `typeof`, `Array.isArray` or `instanceof`
 * gets the answer or the type wrong. `typeof value === "string"` already
 * narrows exactly, so there is no `isString`: see
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-a-guard-and-typeof-arrayisarray-or-instanceof | Choosing between a guard and typeof, Array.isArray or instanceof}.
 *
 * @module is
 */

// Entry point of the API reference (typedoc.json), not of the package. The
// module comment lives here because TypeScript copies the first comment of
// index.ts into the published type declarations, where editors would show it
// as the documentation of the first export of the `is` namespace.
export * from "./index";
