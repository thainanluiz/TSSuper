import { describe, expect, test } from "vitest";
import { expectError } from "../helpers/errors";
import { NOT_PROPS } from "../helpers/props";
import {
  NOT_SIGNALS,
  REASONS,
  SIGNAL_ERROR,
  SIGNAL_KINDS,
  expectAbortError,
  fakeSignal,
  rejectionOf,
  type FakeSignal,
} from "../helpers/signals";
import { delay } from "../helpers/subject";
import {
  advanceTime,
  flushPromises,
  pendingTimers,
  trackPromise,
  useFakeTimers,
} from "../helpers/timers";

const { sleep } = delay;
// The same function, typed to accept anything, for input TypeScript rejects
const callSleep = sleep as unknown as (...args: unknown[]) => Promise<void>;

const MS_ERROR = "ms must be a positive number (at most 2147483647)";
const OPTIONS_ERROR = "options must be an object if defined";

describe("sleep", () => {
  useFakeTimers();

  test("should resolve with undefined after ms", async () => {
    const state = trackPromise(sleep(1000));

    advanceTime(999);
    await flushPromises();
    expect(state()).toEqual({ status: "pending" });

    advanceTime(1);
    await flushPromises();
    expect(state()).toEqual({ status: "fulfilled", value: undefined });
    expect(pendingTimers()).toBe(0);
  });

  test("should return a promise, not a { promise, cancel } object", () => {
    const result = sleep(1000);
    expect(result).toBeInstanceOf(Promise);
    expect(result).not.toHaveProperty("cancel");
  });

  test.each<readonly [string, () => Promise<void>]>([
    ["without options", () => sleep(1000)],
    ["with undefined options", () => sleep(1000, undefined)],
    ["with empty options", () => sleep(1000, {})],
    ["with an undefined signal", () => sleep(1000, { signal: undefined })],
    ["with options without a prototype", () => sleep(1000, Object.create(null))],
  ])("should resolve %s", async (_label, start) => {
    const promise = start();
    advanceTime(1000);
    await expect(promise).resolves.toBeUndefined();
  });

  describe("ms", () => {
    const NOT_NUMBERS: ReadonlyArray<readonly [string, unknown]> = [
      ["a numeric string", "1000"],
      ["null", null],
      ["undefined", undefined],
      ["a boolean", true],
      ["a bigint", 1000n],
    ];

    test.each(NOT_NUMBERS)("should throw a TypeError if ms is %s", (_label, ms) => {
      expectError(() => callSleep(ms), TypeError, MS_ERROR);
    });

    test("should throw a TypeError if called without arguments", () => {
      expectError(() => callSleep(), TypeError, MS_ERROR);
    });

    // 0 is rejected as in fixedDelay, with the same message
    test.each([0, -0, -1, NaN, Infinity, -Infinity, 2147483648])(
      "should throw a RangeError if ms is %o",
      (ms) => {
        expectError(() => sleep(ms), RangeError, MS_ERROR);
      }
    );

    test.each([0.5, 1, 2147483647])("should accept ms %o", (ms) => {
      expect(() => sleep(ms)).not.toThrow();
    });
  });

  describe("options", () => {
    test.each(NOT_PROPS)("should throw a TypeError if options is %s", (_label, options) => {
      expectError(() => callSleep(1000, options), TypeError, OPTIONS_ERROR);
    });

    test.each(NOT_SIGNALS)("should throw a TypeError if signal is %s", (_label, signal) => {
      expectError(() => callSleep(1000, { signal }), TypeError, SIGNAL_ERROR);
    });
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown[], new (message?: string) => Error, string]>([
      ["the type of ms before options", ["x", null], TypeError, MS_ERROR],
      ["the range of ms before options", [0, null], RangeError, MS_ERROR],
      ["ms before signal", [0, { signal: null }], RangeError, MS_ERROR],
      ["options before signal", [1000, "x"], TypeError, OPTIONS_ERROR],
    ])("should report %s", (_label, args, type, message) => {
      expectError(() => callSleep(...args), type, message);
    });

    test("should throw synchronously, without starting any timer or adding a listener", () => {
      const signal = fakeSignal();
      expectError(() => callSleep(0, { signal }), RangeError, MS_ERROR);
      expect(pendingTimers()).toBe(0);
      expect(signal.added()).toBe(0);
    });
  });

  describe.each(SIGNAL_KINDS)("with %s", (_label, create) => {
    test("should resolve after ms when the signal is not aborted, and remove its listener", async () => {
      const { signal, listeners } = create();
      const state = trackPromise(sleep(1000, { signal }));
      expect(listeners()).toBe(1);

      advanceTime(1000);
      await flushPromises();

      expect(state()).toEqual({ status: "fulfilled", value: undefined });
      expect(listeners()).toBe(0);
    });

    test("should reject at once with the reason when aborted during the wait", async () => {
      const { signal, abort, listeners } = create();
      const reason = new Error("stopped");
      const state = trackPromise(sleep(1000, { signal }));

      advanceTime(400);
      abort(reason);
      await flushPromises();

      expect(rejectionOf(state())).toBe(reason);
      expect(pendingTimers()).toBe(0);
      expect(listeners()).toBe(0);
    });

    test("should return a rejected promise, without throwing, starting a timer or adding a listener, when the signal is already aborted", async () => {
      const { signal, abort, listeners } = create();
      const reason = new Error("already");
      abort(reason);

      const state = trackPromise(sleep(1000, { signal }));
      await flushPromises();

      expect(rejectionOf(state())).toBe(reason);
      expect(pendingTimers()).toBe(0);
      expect(listeners()).toBe(0);
    });

    test("should stay resolved when aborted after ms", async () => {
      const { signal, abort } = create();
      const state = trackPromise(sleep(1000, { signal }));

      advanceTime(1000);
      abort(new Error("late"));
      await flushPromises();

      expect(state()).toEqual({ status: "fulfilled", value: undefined });
    });

    test("should leave no listener after many sleeps on one signal", async () => {
      const { signal, abort, listeners } = create();
      const finished = Array.from({ length: 50 }, () => trackPromise(sleep(1000, { signal })));
      const aborted = Array.from({ length: 50 }, () => trackPromise(sleep(5000, { signal })));
      expect(listeners()).toBe(100);

      advanceTime(1000);
      await flushPromises();
      expect(listeners()).toBe(50);

      abort("stop");
      await flushPromises();
      expect(listeners()).toBe(0);
      expect(finished.map((state) => state().status)).toEqual(Array(50).fill("fulfilled"));
      expect(aborted.map((state) => state().status)).toEqual(Array(50).fill("rejected"));
    });
  });

  describe("abort reason", () => {
    test.each(REASONS)("should reject with the reason as it is when it is %s", async (_label, reason) => {
      const signal = fakeSignal();
      const state = trackPromise(sleep(1000, { signal }));
      signal.abort(reason);
      await flushPromises();
      expect(rejectionOf(state())).toBe(reason);
    });

    test("should reject with the signal's own reason after abort() without an argument", async () => {
      const controller = new AbortController();
      const state = trackPromise(sleep(1000, { signal: controller.signal }));
      controller.abort();
      await flushPromises();
      // The runtime sets the reason to a DOMException named AbortError
      expect(rejectionOf(state())).toBe(controller.signal.reason);
      expect((controller.signal.reason as Error).name).toBe("AbortError");
    });

    test.each<readonly [string, (signal: FakeSignal) => void]>([
      ["without a reason", (signal) => signal.abort()],
      ["with an undefined reason", (signal) => signal.abort(undefined)],
    ])("should reject with an AbortError when a signal aborts %s", async (_label, abort) => {
      const signal = fakeSignal();
      const state = trackPromise(sleep(1000, { signal }));
      abort(signal);
      await flushPromises();
      expectAbortError(rejectionOf(state()));
    });

    test("should reject with an AbortError when the signal was already aborted without a reason", async () => {
      const signal = fakeSignal();
      signal.abort();
      const state = trackPromise(sleep(1000, { signal }));
      await flushPromises();
      expectAbortError(rejectionOf(state()));
    });
  });
});
