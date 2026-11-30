import { expectError } from "../helpers/errors";
import { NOT_PROPS, withAnyProps } from "../helpers/props";
import { delay } from "../helpers/subject";
import {
  advanceTime,
  flushPromises,
  pendingTimers,
  trackPromise,
  useFakeTimers,
} from "../helpers/timers";

const { fixedDelay } = delay;
const callFixedDelay = withAnyProps(fixedDelay);

const PROPS_ERROR = "props must be an object";
const MS_ERROR = "ms must be a positive number (at most 2147483647)";
const BREAK_AT_ERROR =
  "breakAt must be a positive number if defined (at most 2147483647)";
const RETURN_ELAPSED_ERROR = "returnElapsed must be a boolean if defined";

describe("fixedDelay", () => {
  useFakeTimers();

  test("should resolve after the specified delay", async () => {
    const { promise } = fixedDelay({ ms: 1000 });
    advanceTime(1000);
    await expect(promise).resolves.toBeUndefined();
  });

  test("should not resolve before the specified delay", async () => {
    const state = trackPromise(fixedDelay({ ms: 1000 }).promise);
    advanceTime(999);
    await flushPromises();
    expect(state()).toEqual({ status: "pending" });
  });

  test("should resolve with elapsed time if returnElapsed is true", async () => {
    const { promise } = fixedDelay({ ms: 1000, returnElapsed: true });
    advanceTime(1000);
    await expect(promise).resolves.toBe(1000);
  });

  test("should resolve early if breakAt is set", async () => {
    const { promise } = fixedDelay({ ms: 1000, breakAt: 500 });
    advanceTime(500);
    await expect(promise).resolves.toBeUndefined();
  });

  test("should resolve with elapsed time if breakAt is set and returnElapsed is true", async () => {
    const { promise } = fixedDelay({
      ms: 1000,
      breakAt: 500,
      returnElapsed: true,
    });
    advanceTime(500);
    await expect(promise).resolves.toBe(500);
  });

  test("should resolve at ms when breakAt equals ms", async () => {
    const state = trackPromise(
      fixedDelay({ ms: 1000, breakAt: 1000, returnElapsed: true }).promise
    );

    advanceTime(999);
    await flushPromises();
    expect(state()).toEqual({ status: "pending" });

    advanceTime(1);
    await flushPromises();
    expect(state()).toEqual({ status: "fulfilled", value: 1000 });
    expect(pendingTimers()).toBe(0);
  });

  test("should resolve at ms when breakAt is greater than ms", async () => {
    const state = trackPromise(
      fixedDelay({ ms: 1000, breakAt: 5000, returnElapsed: true }).promise
    );

    advanceTime(999);
    await flushPromises();
    expect(state()).toEqual({ status: "pending" });

    advanceTime(1);
    await flushPromises();
    expect(state()).toEqual({ status: "fulfilled", value: 1000 });
    expect(pendingTimers()).toBe(0);
  });

  test("should not leave the breakAt timer pending when ms elapses first", async () => {
    const { promise } = fixedDelay({ ms: 100, breakAt: 60000 });
    advanceTime(100);
    // A pending timer would keep a Node.js process alive until breakAt
    expect(pendingTimers()).toBe(0);
    await expect(promise).resolves.toBeUndefined();
  });

  test("should not leave the main timer pending when breakAt elapses first", () => {
    fixedDelay({ ms: 60000, breakAt: 100 });
    advanceTime(100);
    expect(pendingTimers()).toBe(0);
  });

  describe("props", () => {
    test.each<readonly [string, unknown]>([["undefined", undefined], ...NOT_PROPS])(
      "should throw a TypeError if props is %s",
      (_label, props) => {
        expectError(() => callFixedDelay(props), TypeError, PROPS_ERROR);
      }
    );

    test("should throw a TypeError if called without props", () => {
      expectError(() => callFixedDelay(), TypeError, PROPS_ERROR);
    });

    test("should accept an empty object as props and then check ms", () => {
      expectError(() => callFixedDelay({}), TypeError, MS_ERROR);
    });

    test("should accept props without a prototype", async () => {
      const props = Object.assign(Object.create(null), { ms: 1000 });
      const { promise } = fixedDelay(props);
      advanceTime(1000);
      await expect(promise).resolves.toBeUndefined();
    });

    test("should read the fields from getters of a class instance", async () => {
      class DelayOptions {
        get ms() {
          return 1000;
        }
        get returnElapsed(): true {
          return true;
        }
      }
      const { promise } = fixedDelay(new DelayOptions());
      advanceTime(1000);
      await expect(promise).resolves.toBe(1000);
    });
  });

  // Numbers outside (0, 2147483647]. Above 2^31 - 1, setTimeout would
  // silently fire after 1 ms
  const OUT_OF_RANGE_DELAYS = [NaN, Infinity, -Infinity, 0, -0, -1, 2147483648];
  const NOT_NUMBERS: ReadonlyArray<readonly [string, unknown]> = [
    ["a numeric string", "1000"],
    ["null", null],
    ["a boolean", true],
    ["a bigint", 1000n],
  ];

  describe("ms", () => {
    test.each(NOT_NUMBERS)("should throw a TypeError if ms is %s", (_label, ms) => {
      expectError(() => callFixedDelay({ ms }), TypeError, MS_ERROR);
    });

    test("should throw a TypeError if ms is missing", () => {
      expectError(() => callFixedDelay({ breakAt: 500 }), TypeError, MS_ERROR);
    });

    test.each(OUT_OF_RANGE_DELAYS)("should throw a RangeError if ms is %p", (ms) => {
      expectError(() => fixedDelay({ ms }), RangeError, MS_ERROR);
    });

    test.each([0.5, 1, 2147483647])("should accept ms %p", (ms) => {
      expect(() => fixedDelay({ ms })).not.toThrow();
    });
  });

  describe("breakAt", () => {
    test.each(NOT_NUMBERS)(
      "should throw a TypeError if breakAt is %s",
      (_label, breakAt) => {
        expectError(
          () => callFixedDelay({ ms: 1000, breakAt }),
          TypeError,
          BREAK_AT_ERROR
        );
      }
    );

    test.each(OUT_OF_RANGE_DELAYS)(
      "should throw a RangeError if breakAt is %p",
      (breakAt) => {
        expectError(
          () => fixedDelay({ ms: 1000, breakAt }),
          RangeError,
          BREAK_AT_ERROR
        );
      }
    );

    test.each([0.5, 1, 2147483647, undefined])("should accept breakAt %p", (breakAt) => {
      expect(() => fixedDelay({ ms: 1000, breakAt })).not.toThrow();
    });
  });

  describe("returnElapsed", () => {
    test.each<readonly [string, unknown]>([
      ["a string", "true"],
      ["null", null],
      ["0", 0],
      ["1", 1],
    ])("should throw a TypeError if returnElapsed is %s", (_label, returnElapsed) => {
      expectError(
        () => callFixedDelay({ ms: 1000, returnElapsed }),
        TypeError,
        RETURN_ELAPSED_ERROR
      );
    });

    test("should accept returnElapsed undefined", () => {
      expect(() => fixedDelay({ ms: 1000, returnElapsed: undefined })).not.toThrow();
    });
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown, new (message?: string) => Error, string]>([
      ["props before the fields", Object.assign([], { ms: "x" }), TypeError, PROPS_ERROR],
      ["ms before breakAt and returnElapsed", { ms: "x", breakAt: -1, returnElapsed: "y" }, TypeError, MS_ERROR],
      ["the range of ms before breakAt", { ms: -1, breakAt: "x" }, RangeError, MS_ERROR],
      ["breakAt before returnElapsed", { ms: 1000, breakAt: "x", returnElapsed: "y" }, TypeError, BREAK_AT_ERROR],
    ])("should report %s", (_label, props, type, message) => {
      expectError(() => callFixedDelay(props), type, message);
    });

    test("should throw synchronously, without starting any timer", () => {
      expectError(() => fixedDelay({ ms: -1 }), RangeError, MS_ERROR);
      expect(pendingTimers()).toBe(0);
    });
  });

  test("should resolve immediately if cancel is called", async () => {
    const { promise, cancel } = fixedDelay({ ms: 1000 });
    cancel();
    await expect(promise).resolves.toBeUndefined();
  });

  test("should clear all pending timers when cancel is called", () => {
    const { cancel } = fixedDelay({ ms: 1000, breakAt: 500 });
    expect(pendingTimers()).toBe(2);
    cancel();
    expect(pendingTimers()).toBe(0);
  });

  test("should resolve with elapsed time if cancel is called and returnElapsed is true", async () => {
    const { promise, cancel } = fixedDelay({ ms: 1000, returnElapsed: true });
    advanceTime(500);
    cancel();
    await expect(promise).resolves.toBe(500);
  });

  test("should ignore cancel after the delay has already resolved", async () => {
    const { promise, cancel } = fixedDelay({ ms: 1000, returnElapsed: true });
    advanceTime(1000);
    advanceTime(250);
    cancel();
    await expect(promise).resolves.toBe(1000);
  });
});
