/**
 * Throw an error when `value` is falsy, and tell TypeScript that the code after
 * the call runs only when it is truthy.
 *
 * @remarks
 * **Narrowing.** The return type, `asserts value`, narrows the expression you
 * pass as `value` for the rest of the scope, as an `if` would, without the
 * block: after `assert(typeof name === "string")`, `name` is a `string`.
 * TypeScript narrows through an assertion function only when every name in
 * the call has a declared type. Calling it by its import, renamed or not, as
 * `is.assert(...)` from the package root, or from `import * as` works. Taken
 * out of a namespace, as in `const { assert } = is`, its calls fail to compile
 * with error TS2775; give the variable a type to fix it:
 * `const check: typeof assert = is.assert`.
 *
 * **Truthiness.** `value` is checked as in an `if`, as `assert` of Node.js
 * does: `false`, `0`, `""`, `NaN`, `null` and `undefined` throw. To check that
 * a count is defined, write `assert(count !== undefined)`.
 *
 * **The error.** It is a plain `Error` named `AssertionError`, not a class of
 * its own: check it with `error.name === "AssertionError"`, which also
 * matches the error of `assert` from Node.js. Its message is `message`, or
 * `Assertion failed` by default. `message` can also be a function that
 * returns the message: it is called only when the check fails, once and
 * without arguments, so a message that takes work to build costs nothing
 * while the checks pass. If it returns `undefined` or `null`, the default
 * message is used, any other value becomes the message as a string, and if
 * it throws, its error is thrown instead.
 *
 * `message` is checked on every call, before `value`: a `message` that is
 * neither a string nor a function throws a `TypeError` even when `value` is
 * truthy, so the mistake shows at once, not on the day the check fails.
 *
 * @param value - The condition to check, of any type: the call throws when it is falsy.
 * @param message - The message of the error, or a function that returns it. Optional: `Assertion failed` by default.
 *
 * @returns Nothing. When it returns, `value` is truthy, and TypeScript narrows
 * the expression passed as `value`.
 *
 * @throws `TypeError`
 * - `message must be a string or a function if defined`: `message` is defined but is neither a string nor a function, for example `404` or `null`.
 *
 * @throws `Error`
 * - `Assertion failed`, or the message given: `value` is falsy. The error is named `AssertionError`.
 *
 * @example
 * ```ts
 * import { assert } from "@thainanluiz/tssuper/is";
 *
 * const port: unknown = JSON.parse("8080");
 * assert(typeof port === "number", "port must be a number");
 * console.log(port + 1); // => 8081
 * ```
 *
 * @see {@link https://github.com/thainanluiz/TSSuper/tree/main/examples/is/assert | examples/is/assert/}, from the basic use to the advanced ones
 *
 * @since 0.3.2
 */
export function assert(value: unknown, message?: string | (() => string)): asserts value {
  // Checked on every call, so a wrong message shows before the day value is falsy
  if (message !== undefined && typeof message !== "string" && typeof message !== "function") {
    throw new TypeError("message must be a string or a function if defined");
  }
  if (value) return;
  // The message function runs only here, on a failure; undefined from it
  // means the default message
  const error = new Error((typeof message === "function" ? message() : message) ?? "Assertion failed");
  error.name = "AssertionError";
  throw error;
}
