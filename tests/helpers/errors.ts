import { expect } from "vitest";

type ErrorClass = new (...args: any[]) => Error;

/**
 * Assert that `fn` throws synchronously an error of exactly `type` (a
 * subclass does not count) whose message is exactly `message` (a substring
 * does not count). Error messages and classes are part of the public API.
 */
export function expectError(
  fn: () => unknown,
  type: ErrorClass,
  message: string
): void {
  try {
    fn();
  } catch (error) {
    const thrown = error as { constructor?: unknown; message?: unknown } | null;
    expect({
      type: thrown?.constructor,
      message: thrown?.message,
    }).toEqual({ type, message });
    return;
  }

  throw new Error(
    `Expected the function to throw ${type.name}("${message}"), but it did not throw`
  );
}

/**
 * What `fn` throws, to compare by identity with `toBe` (`toThrow` compares
 * only the message). Fails the test if `fn` does not throw.
 */
export function thrownBy(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error("Expected the function to throw, but it did not throw");
}
