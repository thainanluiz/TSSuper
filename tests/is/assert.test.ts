/**
 * is.assert(value, message?) throws when value is falsy, as `if (!value)`
 * decides, and returns undefined otherwise. The error is an Error (no class
 * of its own, so it is the same in the CommonJS and the ESM builds) named
 * "AssertionError", with the message "Assertion failed" or the one given.
 * The message may be a function, called only when the assertion fails;
 * what it throws comes out as it is. message is checked at every call,
 * before the value, so a wrong one fails on the happy path too. Its types
 * (asserts value) are in tests/types/is.test-d.ts.
 */
import { describe, expect, test, vi } from "vitest";
import { expectError, thrownBy } from "../helpers/errors";
import { is } from "../helpers/subject";

type Assert = (value?: unknown, message?: unknown) => void;

// Read at each call, so a missing function fails each test, not the whole file
const assert: Assert = (...args) => (is.assert as Assert)(...args);

const DEFAULT_MESSAGE = "Assertion failed";
const MESSAGE_ERROR = "message must be a string or a function if defined";

/** The error the assertion threw: exactly an Error, named AssertionError, with `message`. */
function expectAssertionError(error: unknown, message: string): void {
  const thrown = error as { constructor?: unknown; name?: unknown; message?: unknown } | null;
  expect({ type: thrown?.constructor, name: thrown?.name, message: thrown?.message }).toEqual({
    type: Error,
    name: "AssertionError",
    message,
  });
}

const FALSY: ReadonlyArray<readonly [label: string, value: unknown]> = [
  ["false", false],
  ["0", 0],
  ["-0", -0],
  ["0n", 0n],
  ["NaN", Number.NaN],
  ["an empty string", ""],
  ["null", null],
  ["undefined", undefined],
];

const TRUTHY: ReadonlyArray<readonly [label: string, value: unknown]> = [
  ["true", true],
  ["1", 1],
  ["-1", -1],
  ["Infinity", Number.POSITIVE_INFINITY],
  ["1n", 1n],
  ['"0"', "0"],
  ['"false"', "false"],
  ["a space", " "],
  ["[]", []],
  ["{}", {}],
  ["new Boolean(false)", new Boolean(false)],
  ["new Number(0)", new Number(0)],
  ['new String("")', new String("")],
  ["a symbol", Symbol("value")],
  ["a function", () => false],
];

const NOT_MESSAGES: ReadonlyArray<readonly [label: string, value: unknown]> = [
  ["null", null],
  ["a number", 404],
  ["a boolean", false],
  ["an object", { message: "text" }],
  ["an array", ["text"]],
  ["a String object", new String("text")],
  ["a symbol", Symbol("text")],
  ["a bigint", 1n],
];

describe("assert", () => {
  test("should take the value and the message", () => {
    expect(is.assert.length).toBe(2);
  });

  describe("a truthy value", () => {
    test.each(TRUTHY)("should pass with %s and return undefined", (_label, value) => {
      expect(assert(value)).toBeUndefined();
      expect(assert(value, "never shown")).toBeUndefined();
    });

    test("should not call the message function", () => {
      const message = vi.fn(() => "never shown");
      assert(true, message);
      assert("ok", message);
      expect(message).not.toHaveBeenCalled();
    });

    test("should not look inside the value, not even a hostile one", () => {
      const reached: string[] = [];
      const record = (trap: string) => () => {
        reached.push(trap);
        throw new Error(`the ${trap} trap`);
      };
      const hostile = new Proxy(
        {},
        { get: record("get"), getPrototypeOf: record("getPrototypeOf"), has: record("has"), ownKeys: record("ownKeys") }
      );
      const { proxy: revoked, revoke } = Proxy.revocable({}, {});
      revoke();
      expect(() => assert(hostile)).not.toThrow();
      expect(() => assert(revoked)).not.toThrow();
      expect(reached).toEqual([]);
    });
  });

  describe("a falsy value", () => {
    test.each(FALSY)("should throw an AssertionError for %s", (_label, value) => {
      expectAssertionError(thrownBy(() => assert(value)), DEFAULT_MESSAGE);
    });

    test("should throw for a missing value", () => {
      expectAssertionError(thrownBy(() => assert()), DEFAULT_MESSAGE);
    });

    test("should throw an Error that prints as an AssertionError", () => {
      const error = thrownBy(() => assert(false)) as Error;
      expect(error).toBeInstanceOf(Error);
      expect(String(error)).toBe("AssertionError: Assertion failed");
      expect(Object.prototype.toString.call(error)).toBe("[object Error]");
      expect(typeof error.stack).toBe("string");
      expect(error.stack?.split("\n")[0]).toBe("AssertionError: Assertion failed");
      expect("cause" in error).toBe(false);
      const isError = (Error as { isError?: (value: unknown) => boolean }).isError;
      if (isError !== undefined) expect(isError(error)).toBe(true);
    });

    test("should throw a new error each time", () => {
      const first = thrownBy(() => assert(0));
      const second = thrownBy(() => assert(0));
      expectAssertionError(first, DEFAULT_MESSAGE);
      expectAssertionError(second, DEFAULT_MESSAGE);
      expect(second).not.toBe(first);
    });
  });

  describe("the message", () => {
    test("should be the given string, as it is", () => {
      expectAssertionError(thrownBy(() => assert(null, "user must be signed in")), "user must be signed in");
      expectAssertionError(thrownBy(() => assert(0, "  spaced  ")), "  spaced  ");
      const error = thrownBy(() => assert(false, "")) as Error;
      expectAssertionError(error, "");
      expect(String(error)).toBe("AssertionError");
    });

    test("should be the default when it is undefined", () => {
      expectAssertionError(thrownBy(() => assert(false, undefined)), DEFAULT_MESSAGE);
    });

    test("should come from the function, called once and with no arguments, when the assertion fails", () => {
      const message = vi.fn(() => "built when needed");
      expectAssertionError(thrownBy(() => assert(false, message)), "built when needed");
      expect(message).toHaveBeenCalledTimes(1);
      expect(message.mock.calls[0]).toEqual([]);
    });

    test("should be the default when the function gives undefined or null", () => {
      expectAssertionError(thrownBy(() => assert(false, () => undefined)), DEFAULT_MESSAGE);
      expectAssertionError(thrownBy(() => assert(false, () => null)), DEFAULT_MESSAGE);
    });

    test("should be what the function gives, as the Error constructor turns it into text", () => {
      expectAssertionError(thrownBy(() => assert(false, () => "")), "");
      expectAssertionError(thrownBy(() => assert(false, () => 42)), "42");
    });

    test("should let the error of the function out as it is", () => {
      const failure = new RangeError("the message failed");
      expect(
        thrownBy(() =>
          assert(false, () => {
            throw failure;
          })
        )
      ).toBe(failure);
    });
  });

  describe("a message that is neither a string nor a function", () => {
    test.each(NOT_MESSAGES)("should throw a TypeError for %s, even when the value is truthy", (_label, message) => {
      expectError(() => assert(true, message), TypeError, MESSAGE_ERROR);
    });

    test.each(NOT_MESSAGES)("should throw the TypeError for %s, not the AssertionError", (_label, message) => {
      expectError(() => assert(false, message), TypeError, MESSAGE_ERROR);
    });
  });

  test("should work out of its namespace", () => {
    const { assert: detached } = is;
    expect(() => (detached as Assert)(1)).not.toThrow();
    expectAssertionError(thrownBy(() => (detached as Assert)(0)), DEFAULT_MESSAGE);
  });
});
