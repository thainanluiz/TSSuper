/**
 * Check whether a value is a promise or another thenable (an object with a
 * `then` method), such as the result of an async function.
 */
export function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    value != null && typeof (value as { then?: unknown }).then === "function"
  );
}
