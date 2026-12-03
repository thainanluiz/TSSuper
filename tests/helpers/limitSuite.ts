/**
 * The tests that debounce and throttle share: the validation of the props,
 * the abort signal, and where the errors of the callback go. Each test file
 * calls these inside its `useFakeTimers()` block and adds its own rules.
 */
import { describe, expect, test, vi } from "vitest";
import { expectError, thrownBy } from "./errors";
import type { Limited } from "./limitFuzz";
import { NOT_PROPS } from "./props";
import { NOT_SIGNALS, SIGNAL_ERROR, SIGNAL_KINDS, fakeSignal } from "./signals";
import { advanceTime, captureProcessErrors, pendingTimers } from "./timers";
import { NOT_NUMBERS } from "./values";

export const PROPS_ERROR = "props must be an object";
export const CALLBACK_ERROR = "callback must be a function";
export const MS_ERROR = "ms must be a positive number (at most 2147483647)";
export const LEADING_ERROR = "leading must be a boolean if defined";
export const TRAILING_ERROR = "trailing must be a boolean if defined";
export const MAX_WAIT_ERROR = "maxWait must be a positive number if defined (at most 2147483647)";
export const MAX_WAIT_BELOW_MS_ERROR = "maxWait must be greater than or equal to ms";
export const NO_EDGE_ERROR = "leading and trailing must not both be false";

/** Not positive, not finite, or above 2147483647: what ms and maxWait reject */
export const OUT_OF_RANGE_DELAYS = [NaN, Infinity, -Infinity, 0, -0, -1, 2147483648];

/** What leading and trailing reject */
export const NOT_BOOLEANS: ReadonlyArray<readonly [label: string, value: unknown]> = [
  ["a string", "true"],
  ["null", null],
  ["0", 0],
  ["1", 1],
  ["a Boolean object", new Boolean(true)],
];

type ErrorClass = new (message?: string) => Error;

export type LimitSubject = {
  name: "debounce" | "throttle";
  /** Calls the function under test with any props (read at each call) */
  create: (...args: unknown[]) => Limited;
};

/** A call at `t` (ms from the start), or flush() or cancel() at `t` */
export type Step = number | readonly [t: number, action: "flush" | "cancel"];

/** `from`, `from + step`, ..., `to` */
export const every = (step: number, from: number, to: number): number[] =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

/**
 * Play `steps` on the fake clock with a function made by `create` (ms 100
 * unless `props` says otherwise). Each call passes its time as the only
 * argument. Then the clock goes on `after` ms. Returns the runs as
 * `[time of the run, argument]`, and the most timers seen after any step.
 */
export function playSchedule(
  create: LimitSubject["create"],
  props: Record<string, unknown>,
  steps: readonly Step[],
  after = 1000
): { runs: Array<[number, unknown]>; mostTimers: number; limited: Limited } {
  const start = Date.now();
  const runs: Array<[number, unknown]> = [];
  const limited = create({ callback: (value: unknown) => runs.push([Date.now() - start, value]), ms: 100, ...props });
  let mostTimers = 0;
  for (const step of steps) {
    const [t, action] = typeof step === "number" ? [step, "call" as const] : step;
    advanceTime(start + t - Date.now());
    if (action === "call") limited(t);
    else limited[action]();
    mostTimers = Math.max(mostTimers, pendingTimers());
  }
  advanceTime(after);
  return { runs, mostTimers, limited };
}

/** Something with the listener methods of a signal, real or fake */
type Listenable = { addEventListener(type: string, listener: () => void): void };

export function describeLimitValidation({ name, create }: LimitSubject): void {
  const callback = () => {};
  const debounce = name === "debounce";

  describe("props", () => {
    test.each<readonly [string, unknown]>([["undefined", undefined], ...NOT_PROPS])(
      "should throw a TypeError if props is %s",
      (_label, props) => {
        expectError(() => create(props), TypeError, PROPS_ERROR);
      }
    );

    test("should throw a TypeError if called without props", () => {
      expectError(() => create(), TypeError, PROPS_ERROR);
    });

    test("should accept props without a prototype and read getters of a class instance", () => {
      const runs: string[] = [];
      class Props {
        get callback() {
          return (value: string) => runs.push(value);
        }
        get ms() {
          return 100;
        }
        get leading() {
          return true;
        }
      }
      create(Object.assign(Object.create(null), { callback: (value: string) => runs.push(value), ms: 100, leading: true }))(
        "plain"
      );
      create(new Props())("from a class");
      expect(runs).toEqual(["plain", "from a class"]);
    });

    test("should read the props once, when it is created", () => {
      const first = vi.fn();
      const props: Record<string, unknown> = { callback: first, ms: 100 };
      const limited = create(props);
      props.callback = vi.fn();
      props.ms = 1000;
      limited(1);
      advanceTime(100);
      expect(first.mock.calls).toEqual([[1]]);
      expect(props.callback).not.toHaveBeenCalled();
    });
  });

  describe("callback", () => {
    test.each<readonly [string, unknown]>([
      ["undefined", undefined],
      ["null", null],
      ["a number", 1],
      ["a string", "callback"],
      ["an object", {}],
      ["a promise", Promise.resolve(1)],
    ])("should throw a TypeError if callback is %s", (_label, value) => {
      expectError(() => create({ callback: value, ms: 100 }), TypeError, CALLBACK_ERROR);
    });

    test("should throw a TypeError if callback is missing", () => {
      expectError(() => create({ ms: 100 }), TypeError, CALLBACK_ERROR);
    });
  });

  describe("ms", () => {
    test.each<readonly [string, unknown]>([["undefined", undefined], ...NOT_NUMBERS])(
      "should throw a TypeError if ms is %s",
      (_label, ms) => {
        expectError(() => create({ callback, ms }), TypeError, MS_ERROR);
      }
    );

    test("should throw a TypeError if ms is missing", () => {
      expectError(() => create({ callback }), TypeError, MS_ERROR);
    });

    test.each(OUT_OF_RANGE_DELAYS)("should throw a RangeError if ms is %o", (ms) => {
      expectError(() => create({ callback, ms }), RangeError, MS_ERROR);
    });

    test.each([0.5, 1, 2147483647])("should accept ms %o", (ms) => {
      expect(() => create({ callback, ms })(1)).not.toThrow();
    });
  });

  describe.each(["leading", "trailing"] as const)("%s", (edge) => {
    const ERROR = edge === "leading" ? LEADING_ERROR : TRAILING_ERROR;

    test.each(NOT_BOOLEANS)(`should throw a TypeError if ${edge} is %s`, (_label, value) => {
      expectError(() => create({ callback, ms: 100, [edge]: value }), TypeError, ERROR);
    });

    // The other edge stays on: both off is an error of its own
    test.each([true, false, undefined])(`should accept ${edge} %o`, (value) => {
      const other = edge === "leading" ? "trailing" : "leading";
      expect(() => create({ callback, ms: 100, [edge]: value, [other]: true })).not.toThrow();
    });
  });

  describe("leading and trailing", () => {
    test("should throw a RangeError if both are false", () => {
      expectError(() => create({ callback, ms: 100, leading: false, trailing: false }), RangeError, NO_EDGE_ERROR);
    });

    if (debounce) {
      test("should throw a RangeError for trailing: false alone, since leading defaults to false", () => {
        expectError(() => create({ callback, ms: 100, trailing: false }), RangeError, NO_EDGE_ERROR);
      });
    } else {
      test.each([{ leading: false }, { trailing: false }])("should accept %o alone, since the other defaults to true", (edges) => {
        expect(() => create({ callback, ms: 100, ...edges })).not.toThrow();
      });
    }
  });

  if (debounce) {
    describe("maxWait", () => {
      test.each(NOT_NUMBERS)("should throw a TypeError if maxWait is %s", (_label, maxWait) => {
        expectError(() => create({ callback, ms: 100, maxWait }), TypeError, MAX_WAIT_ERROR);
      });

      test.each(OUT_OF_RANGE_DELAYS)("should throw a RangeError if maxWait is %o", (maxWait) => {
        expectError(() => create({ callback, ms: 100, maxWait }), RangeError, MAX_WAIT_ERROR);
      });

      test.each([99.5, 50, 1, 0.5])("should throw a RangeError if maxWait is %o, below ms 100", (maxWait) => {
        expectError(() => create({ callback, ms: 100, maxWait }), RangeError, MAX_WAIT_BELOW_MS_ERROR);
      });

      test.each([100, 100.5, 2147483647, undefined])("should accept maxWait %o with ms 100", (maxWait) => {
        expect(() => create({ callback, ms: 100, maxWait })(1)).not.toThrow();
      });

      test("should accept ms and maxWait both 2147483647", () => {
        expect(() => create({ callback, ms: 2147483647, maxWait: 2147483647 })(1)).not.toThrow();
      });
    });
  } else {
    describe("maxWait", () => {
      test("should not read a maxWait passed from JavaScript", () => {
        const props = { callback, ms: 100 };
        const read = vi.fn(() => "not a number");
        Object.defineProperty(props, "maxWait", { get: read, enumerable: true });
        expect(() => create(props)).not.toThrow();
        expect(read).not.toHaveBeenCalled();
      });

      test("should run the same with a maxWait passed from JavaScript", () => {
        const plain = vi.fn();
        const withMaxWait = vi.fn();
        const limited = [create({ callback: plain, ms: 100 }), create({ callback: withMaxWait, ms: 100, maxWait: 1 })];
        const start = Date.now();
        for (const t of [0, 50, 150, 160, 170]) {
          advanceTime(start + t - Date.now());
          for (const fn of limited) fn(t);
        }
        advanceTime(1000);
        expect(plain.mock.calls).toEqual([[0], [50], [170]]);
        expect(withMaxWait.mock.calls).toEqual(plain.mock.calls);
      });
    });
  }

  describe("signal", () => {
    test.each(NOT_SIGNALS)("should throw a TypeError if signal is %s", (_label, signal) => {
      expectError(() => create({ callback, ms: 100, signal }), TypeError, SIGNAL_ERROR);
    });

    test("should accept signal undefined", () => {
      expect(() => create({ callback, ms: 100, signal: undefined })).not.toThrow();
    });
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown, ErrorClass, string]>([
      ["props before the fields", Object.assign([], { callback: "x" }), TypeError, PROPS_ERROR],
      ["callback before ms", { callback: "x", ms: 0 }, TypeError, CALLBACK_ERROR],
      ["the type of ms before leading", { callback, ms: "x", leading: 1 }, TypeError, MS_ERROR],
      ["the range of ms before leading", { callback, ms: 0, leading: 1 }, RangeError, MS_ERROR],
      ["leading before trailing", { callback, ms: 100, leading: 1, trailing: 1 }, TypeError, LEADING_ERROR],
      ["trailing before signal", { callback, ms: 100, trailing: 1, signal: 1 }, TypeError, TRAILING_ERROR],
      // The relations come last, once every field is valid
      ["signal before leading and trailing both false", { callback, ms: 100, leading: false, trailing: false, signal: 1 }, TypeError, SIGNAL_ERROR],
      ...(debounce
        ? ([
            ["trailing before maxWait", { callback, ms: 100, trailing: 1, maxWait: "x" }, TypeError, TRAILING_ERROR],
            ["maxWait before signal", { callback, ms: 100, maxWait: "x", signal: 1 }, TypeError, MAX_WAIT_ERROR],
            ["the range of maxWait before signal", { callback, ms: 100, maxWait: 0, signal: 1 }, RangeError, MAX_WAIT_ERROR],
            ["signal before maxWait below ms", { callback, ms: 100, maxWait: 50, signal: 1 }, TypeError, SIGNAL_ERROR],
            [
              "maxWait below ms before leading and trailing both false",
              { callback, ms: 100, maxWait: 50, leading: false, trailing: false },
              RangeError,
              MAX_WAIT_BELOW_MS_ERROR,
            ],
          ] as Array<readonly [string, unknown, ErrorClass, string]>)
        : []),
    ])("should report %s", (_label, props, type, message) => {
      expectError(() => create(props), type, message);
    });

    test("should throw synchronously, without calling the callback, starting a timer or adding a listener", () => {
      const signal = fakeSignal();
      const spy = vi.fn();
      expectError(() => create({ callback: spy, ms: 100, leading: false, trailing: false, signal }), RangeError, NO_EDGE_ERROR);
      expect(spy).not.toHaveBeenCalled();
      expect(pendingTimers()).toBe(0);
      expect(signal.added()).toBe(0);
    });

    test("should check nothing at the calls: the returned function takes any arguments and passes them on", () => {
      const spy = vi.fn();
      const limited = create({ callback: spy, ms: 100, leading: true });
      const object = {};
      expect(() => limited()).not.toThrow();
      expect(() => limited(undefined, null, 1, "x", object)).not.toThrow();
      advanceTime(100);
      expect(spy.mock.calls).toEqual([[], [undefined, null, 1, "x", object]]);
      expect(spy.mock.calls[1]?.[4]).toBe(object);
    });
  });
}

/**
 * The abort signal. Every function here makes its first call wait
 * (`leading: false`), unless the test says otherwise.
 */
export function describeLimitSignal({ create }: LimitSubject): void {
  describe.each(SIGNAL_KINDS)("with %s", (_label, makeSignal) => {
    test("should give a function that never runs, and add no listener, if the signal is already aborted", () => {
      const { signal, abort, listeners } = makeSignal();
      abort(new Error("before"));
      const callback = vi.fn();
      let limited: Limited | undefined;
      expect(() => {
        limited = create({ callback, ms: 100, leading: true, signal });
      }).not.toThrow();
      const inert = limited as Limited;
      expect(inert(1)).toBeUndefined();
      inert(2);
      expect(inert.pending()).toBe(false);
      expect(inert.flush()).toBeUndefined();
      expect(inert.cancel()).toBeUndefined();
      expect(pendingTimers()).toBe(0);
      advanceTime(1000);
      expect(callback).not.toHaveBeenCalled();
      expect(listeners()).toBe(0);
    });

    test("should drop the waiting call, clear the timer and remove its listener on abort, and do nothing after it", () => {
      const { signal, abort, listeners } = makeSignal();
      const callback = vi.fn();
      const limited = create({ callback, ms: 100, leading: false, signal });
      expect(listeners()).toBe(1);
      limited(1);
      expect(limited.pending()).toBe(true);
      expect(pendingTimers()).toBe(1);
      advanceTime(50);
      abort(new Error("stop"));
      expect(limited.pending()).toBe(false);
      expect(pendingTimers()).toBe(0);
      expect(listeners()).toBe(0);
      limited(2);
      limited.flush();
      limited.cancel();
      limited(3);
      expect(limited.pending()).toBe(false);
      expect(pendingTimers()).toBe(0);
      advanceTime(1000);
      expect(callback).not.toHaveBeenCalled();
    });

    test("should add one listener per function and keep it through runs and cancel(), until the abort", () => {
      const { signal, abort, listeners } = makeSignal();
      const first = create({ callback: () => {}, ms: 100, leading: false, signal });
      const second = create({ callback: () => {}, ms: 100, leading: false, signal });
      expect(listeners()).toBe(2);
      first(1);
      advanceTime(100);
      first(2);
      first.cancel();
      second(1);
      second.flush();
      expect(listeners()).toBe(2);
      abort(undefined);
      expect(listeners()).toBe(0);
    });

    test("should run nothing when a listener added before its own calls it or flush() during the abort", () => {
      const { signal, abort } = makeSignal();
      const callback = vi.fn();
      let limited: Limited | undefined;
      // Added first, so it runs first: the signal is already aborted then
      (signal as Listenable).addEventListener("abort", () => {
        limited?.(3);
        limited?.flush();
      });
      limited = create({ callback, ms: 100, leading: true, signal });
      limited(1);
      limited(2);
      abort(new Error("stop"));
      advanceTime(1000);
      expect(callback.mock.calls).toEqual([[1]]);
      expect(limited.pending()).toBe(false);
      expect(pendingTimers()).toBe(0);
    });

    test("should end the run in progress normally when the callback aborts its own signal, and run nothing more", () => {
      const { signal, abort, listeners } = makeSignal();
      const callback = vi.fn((value: number) => {
        if (value === 1) abort(new Error("from the callback"));
      });
      const limited = create({ callback, ms: 100, leading: true, signal });
      expect(() => limited(1)).not.toThrow();
      limited(2);
      advanceTime(1000);
      expect(callback.mock.calls).toEqual([[1]]);
      expect(limited.pending()).toBe(false);
      expect(pendingTimers()).toBe(0);
      expect(listeners()).toBe(0);
    });
  });
}

/** Where an error of the callback goes, and what a call returns */
export function describeLimitErrors({ create }: LimitSubject): void {
  const error = new Error("from the callback");

  test("should throw the error of a run in the call to the caller, as it is, and keep working", () => {
    const callback = vi.fn((value: number) => {
      if (value === 1) throw error;
    });
    const limited = create({ callback, ms: 100, leading: true });
    expect(thrownBy(() => limited(1))).toBe(error);
    limited(2);
    expect(limited.pending()).toBe(true);
    expect(pendingTimers()).toBe(1);
    advanceTime(100);
    expect(callback.mock.calls).toEqual([[1], [2]]);
  });

  test("should throw the error of a run in flush() to the caller, as it is, and keep working", () => {
    const callback = vi.fn((value: number) => {
      if (value === 1) throw error;
    });
    const limited = create({ callback, ms: 100, leading: false });
    limited(1);
    expect(thrownBy(() => limited.flush())).toBe(error);
    expect(limited.pending()).toBe(false);
    expect(pendingTimers()).toBeLessThanOrEqual(1);
    advanceTime(1000);
    expect(callback.mock.calls).toEqual([[1]]);
    expect(pendingTimers()).toBe(0);
    limited(2);
    advanceTime(100);
    expect(callback.mock.calls).toEqual([[1], [2]]);
  });

  test("should let the error of a run in the timer out of the timer, as it is, and keep working", () => {
    const callback = vi.fn((value: number) => {
      if (value === 1) throw error;
    });
    const limited = create({ callback, ms: 100, leading: false });
    limited(1);
    // Fake timers throw out of advanceTime what a timer throws
    expect(thrownBy(() => advanceTime(100))).toBe(error);
    expect(limited.pending()).toBe(false);
    limited(2);
    advanceTime(100);
    expect(callback.mock.calls).toEqual([[1], [2]]);
    advanceTime(1000);
    expect(pendingTimers()).toBe(0);
  });

  test("should leave the error of a run in a real timer uncaught, as a plain setTimeout does", async () => {
    vi.useRealTimers();
    const { uncaught, unhandled } = await captureProcessErrors(async () => {
      const limited = create({
        callback: () => {
          throw error;
        },
        ms: 1,
        leading: false,
      });
      limited(1);
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(uncaught).toHaveLength(1);
    expect(uncaught[0]).toBe(error);
    expect(unhandled).toEqual([]);
  });

  test("should leave the rejection of an async callback unhandled, in the call and in the timer", async () => {
    const reason = new Error("rejected");
    const { uncaught, unhandled } = await captureProcessErrors(() => {
      const limited = create({ callback: () => Promise.reject(reason), ms: 100, leading: true });
      expect(limited(1)).toBeUndefined();
      limited(2);
      advanceTime(100);
    });
    expect(uncaught).toEqual([]);
    expect(unhandled).toHaveLength(2);
    expect(unhandled.every((value) => value === reason)).toBe(true);
  });

  test("should return undefined from the function, flush() and cancel(), whatever the callback returns", () => {
    const limited = create({ callback: () => 42, ms: 100, leading: true });
    expect(limited(1)).toBeUndefined();
    expect(limited(2)).toBeUndefined();
    expect(limited.flush()).toBeUndefined();
    expect(limited(3)).toBeUndefined();
    expect(limited.cancel()).toBeUndefined();
    expect(typeof limited.pending()).toBe("boolean");
  });
}
