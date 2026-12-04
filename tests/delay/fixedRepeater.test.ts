import { describe, expect, test, vi } from "vitest";
import { deferred, type Deferred } from "../helpers/deferred";
import { expectError } from "../helpers/errors";
import { NOT_PROPS, withAnyProps } from "../helpers/props";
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
  advanceTimeAsync,
  flushPromises,
  pendingTimers,
  recordTimeoutDelays,
  shiftClock,
  sleep,
  trackPromise,
  useFakeTimers,
} from "../helpers/timers";

const { fixedRepeater } = delay;
const callFixedRepeater = withAnyProps(fixedRepeater);

const PROPS_ERROR = "props must be an object";
const CALLBACK_ERROR = "callback must be a function";
const MS_ERROR = "ms must be a positive number (at most 2147483647)";
const TIMES_ERROR = "times must be a positive integer (at most 9007199254740991)";

describe("fixedRepeater", () => {
  useFakeTimers();

  test("should call the callback the specified number of times with the specified delay", async () => {
    const callback = vi.fn();
    const { promise } = fixedRepeater({ callback, ms: 1000, times: 3 });
    advanceTime(3000);
    expect(callback).toHaveBeenCalledTimes(3);
    await expect(promise).resolves.toBe(3);
  });

  test("should call the callback with the specified delay", async () => {
    const callback = vi.fn();
    const { promise } = fixedRepeater({ callback, ms: 1000, times: 3 });
    advanceTime(1000);
    expect(callback).toHaveBeenCalledTimes(1);
    advanceTime(1000);
    expect(callback).toHaveBeenCalledTimes(2);
    advanceTime(1000);
    expect(callback).toHaveBeenCalledTimes(3);
    await expect(promise).resolves.toBe(3);
  });

  test("should call the callback with no arguments, and ignore what it returns or its promise resolves with", async () => {
    const results: unknown[] = [42, Promise.resolve("ignored"), { then: (resolve: (value: unknown) => void) => resolve(7) }];
    const callback = vi.fn(() => results.shift());
    const { promise } = fixedRepeater({ callback, ms: 1000, times: 3 });
    // An async callback settles before the next wait starts
    for (let i = 0; i < 3; i++) {
      advanceTime(1000);
      await flushPromises();
    }
    expect(callback.mock.calls).toEqual([[], [], []]);
    await expect(promise).resolves.toBe(3);
  });

  test("should call the callback once and resolve with 1 when times is 1", async () => {
    const callback = vi.fn();
    const state = trackPromise(
      fixedRepeater({ callback, ms: 1000, times: 1 }).promise
    );

    advanceTime(999);
    await flushPromises();
    expect(callback).not.toHaveBeenCalled();
    expect(state()).toEqual({ status: "pending" });

    advanceTime(1);
    await flushPromises();
    expect(callback).toHaveBeenCalledTimes(1);
    expect(state()).toEqual({ status: "fulfilled", value: 1 });
    expect(pendingTimers()).toBe(0);

    advanceTime(10000);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  test("should stop the interval after the last repetition", () => {
    const callback = vi.fn();
    fixedRepeater({ callback, ms: 1000, times: 2 });
    advanceTime(10000);
    expect(callback).toHaveBeenCalledTimes(2);
    expect(pendingTimers()).toBe(0);
  });

  test("should resolve early if cancel is called", async () => {
    const callback = vi.fn();
    const { promise, cancel } = fixedRepeater({ callback, ms: 1000, times: 3 });
    advanceTime(2000);
    cancel();
    expect(callback).toHaveBeenCalledTimes(2);
    await expect(promise).resolves.toBe(2);
  });

  test.each([1, 2, 3])(
    "counts the current call when cancelled inside callback %i",
    async (cancelOn) => {
      let calls = 0;
      const callback = vi.fn(() => {
        calls++;
        if (calls === cancelOn) repeater.cancel();
      });
      const repeater = fixedRepeater({ callback, ms: 1000, times: 3 });

      advanceTime(10000);

      await expect(repeater.promise).resolves.toBe(cancelOn);
      expect(callback).toHaveBeenCalledTimes(cancelOn);
      expect(pendingTimers()).toBe(0);
    }
  );

  test("should resolve with the count and not reject if a callback cancels and then throws", async () => {
    // cancel wins: the error thrown after it is ignored
    let calls = 0;
    const callback = vi.fn(() => {
      calls++;
      if (calls === 2) {
        repeater.cancel();
        throw new Error("after cancel");
      }
    });
    const repeater = fixedRepeater({ callback, ms: 1000, times: 3 });
    const state = trackPromise(repeater.promise);

    advanceTime(10000);
    await flushPromises();

    expect(state()).toEqual({ status: "fulfilled", value: 2 });
    expect(callback).toHaveBeenCalledTimes(2);
    expect(pendingTimers()).toBe(0);
  });

  test("should resolve with 0 if cancel is called before the first call", async () => {
    const callback = vi.fn();
    const { promise, cancel } = fixedRepeater({ callback, ms: 1000, times: 3 });
    advanceTime(999);
    cancel();
    expect(pendingTimers()).toBe(0);
    advanceTime(10000);
    expect(callback).not.toHaveBeenCalled();
    await expect(promise).resolves.toBe(0);
  });

  test("should not call the callback again after cancel", () => {
    const callback = vi.fn();
    const { cancel } = fixedRepeater({ callback, ms: 1000, times: 5 });
    advanceTime(1000);
    cancel();
    advanceTime(10000);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(pendingTimers()).toBe(0);
  });

  test("should ignore cancel after all repetitions are done", async () => {
    const callback = vi.fn();
    const { promise, cancel } = fixedRepeater({ callback, ms: 1000, times: 3 });
    advanceTime(3000);
    await expect(promise).resolves.toBe(3);

    expect(() => cancel()).not.toThrow();
    advanceTime(10000);

    expect(callback).toHaveBeenCalledTimes(3);
    expect(pendingTimers()).toBe(0);
    await expect(promise).resolves.toBe(3);
  });

  test("should reject and stop repeating if the callback throws", async () => {
    const error = new Error("boom");
    const callback = vi.fn(() => {
      throw error;
    });
    const { promise } = fixedRepeater({ callback, ms: 1000, times: 5 });
    const state = trackPromise(promise);

    advanceTime(5000);
    await flushPromises();

    expect(callback).toHaveBeenCalledTimes(1);
    expect(pendingTimers()).toBe(0);
    expect(state().status).toBe("rejected");
    await expect(promise).rejects.toBe(error);
  });

  test("should ignore cancel after the callback has thrown", async () => {
    const error = new Error("boom");
    const callback = vi.fn(() => {
      throw error;
    });
    const { promise, cancel } = fixedRepeater({ callback, ms: 1000, times: 5 });
    const state = trackPromise(promise);

    advanceTime(1000);
    await flushPromises();
    expect(state().status).toBe("rejected");

    expect(() => cancel()).not.toThrow();
    advanceTime(10000);
    await flushPromises();

    expect(callback).toHaveBeenCalledTimes(1);
    expect(pendingTimers()).toBe(0);
    expect(state().status).toBe("rejected");
    await expect(promise).rejects.toBe(error);
  });

  test.each([null, 42, { then: "not a function" }])(
    "should treat a callback returning %o as synchronous",
    async (value) => {
      const callback = vi.fn(() => value);
      const { promise } = fixedRepeater({ callback, ms: 1000, times: 3 });
      advanceTime(3000);
      expect(callback).toHaveBeenCalledTimes(3);
      await expect(promise).resolves.toBe(3);
    }
  );

  test("should reject and stop repeating if reading then from the returned value throws", async () => {
    // A revoked Proxy, for example, throws on any property read
    const error = new Error("then getter");
    const callback = vi.fn(() => ({
      get then(): never {
        throw error;
      },
    }));
    const { promise } = fixedRepeater({ callback, ms: 1000, times: 3 });
    const state = trackPromise(promise);

    advanceTime(1000);
    await flushPromises();

    expect(state().status).toBe("rejected");
    await expect(promise).rejects.toBe(error);
    advanceTime(10000);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(pendingTimers()).toBe(0);
  });

  describe("rhythm", () => {
    // Each call starts ms after the previous one started, as with setInterval,
    // but never before the previous one has finished

    // Each call does workMs of synchronous work, simulated by moving the clock
    function syncWork(workMs: number) {
      const t0 = Date.now();
      const starts: number[] = [];
      const ends: number[] = [];
      const callback = vi.fn(() => {
        starts.push(Date.now() - t0);
        shiftClock(workMs);
        ends.push(Date.now() - t0);
      });
      return { callback, starts, ends };
    }

    // Each call returns a promise that a timer settles workMs later
    function asyncWork(workMs: number) {
      const t0 = Date.now();
      const starts: number[] = [];
      const ends: number[] = [];
      const callback = vi.fn(async () => {
        starts.push(Date.now() - t0);
        await sleep(workMs);
        ends.push(Date.now() - t0);
      });
      return { callback, starts, ends };
    }

    // Time from the end of each call to the start of the next one
    function gaps(starts: number[], ends: number[]): number[] {
      return starts.slice(1).map((start, i) => start - (ends[i] ?? NaN));
    }

    // "Right away" is the next timer turn: a 0 ms timer set while timers run
    // fires 1 ms later, in Node.js and in the fake clock alike. A negative gap
    // would mean overlapping calls.
    function expectRightAway(gapList: number[]): void {
      for (const gap of gapList) {
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThanOrEqual(1);
      }
    }

    test("should start each call ms after the previous one started when a sync callback takes time", async () => {
      // Same rhythm as setInterval (0.0.12): 300 ms of work does not delay the next call
      const { callback, starts, ends } = syncWork(300);
      const { promise } = fixedRepeater({ callback, ms: 500, times: 3 });

      advanceTime(10000);

      expect(starts).toEqual([500, 1000, 1500]);
      expect(ends).toEqual([800, 1300, 1800]);
      await expect(promise).resolves.toBe(3);
    });

    test("should start the next call right after a sync callback slower than ms", async () => {
      const { callback, starts, ends } = syncWork(700);
      const { promise } = fixedRepeater({ callback, ms: 500, times: 3 });

      advanceTime(10000);

      expect(starts).toHaveLength(3);
      expect(starts[0]).toBe(500);
      expectRightAway(gaps(starts, ends));
      await expect(promise).resolves.toBe(3);
    });

    test("should start each call ms after the previous one started when an async callback settles within ms", async () => {
      const { callback, starts, ends } = asyncWork(200);
      const { promise } = fixedRepeater({ callback, ms: 500, times: 3 });

      await advanceTimeAsync(10000);

      expect(starts).toEqual([500, 1000, 1500]);
      expect(ends).toEqual([700, 1200, 1700]);
      await expect(promise).resolves.toBe(3);
    });

    test("should start the next call as soon as an async callback slower than ms settles", async () => {
      const { callback, starts, ends } = asyncWork(700);
      const { promise } = fixedRepeater({ callback, ms: 500, times: 3 });

      await advanceTimeAsync(10000);

      expect(ends).toHaveLength(3);
      expect(starts[0]).toBe(500);
      expectRightAway(gaps(starts, ends));
      await expect(promise).resolves.toBe(3);
    });

    test("should not wait longer than ms when the clock goes back during a call", () => {
      // The measured time is clamped at 0: a clock going back 1000 ms must not
      // add 1000 ms to the wait
      let calls = 0;
      const callback = vi.fn(() => {
        calls++;
        if (calls === 1) shiftClock(-1000);
      });
      fixedRepeater({ callback, ms: 500, times: 2 });

      advanceTime(500);
      expect(callback).toHaveBeenCalledTimes(1);
      advanceTime(499);
      expect(callback).toHaveBeenCalledTimes(1);
      advanceTime(1);
      expect(callback).toHaveBeenCalledTimes(2);
    });

    // The measured time is also clamped at ms, so the delay is never negative:
    // Node.js prints a TimeoutNegativeWarning for a negative delay. The fake
    // clock runs it as 0 without a warning, so these tests look at the delay
    // asked for, not at when the call happens.
    test("should never ask setTimeout for a negative delay when a sync call takes longer than ms", () => {
      const delays = recordTimeoutDelays();
      const callback = vi.fn(() => shiftClock(700));
      fixedRepeater({ callback, ms: 500, times: 3 });

      advanceTime(10000);

      expect(callback).toHaveBeenCalledTimes(3);
      expect(delays()).toEqual([500, 0, 0]);
    });

    test("should never ask setTimeout for a negative delay when an async call takes longer than ms", async () => {
      const delays = recordTimeoutDelays();
      const slow = deferred();
      const callback = vi.fn(() => slow.promise);
      fixedRepeater({ callback, ms: 1000, times: 2 });

      advanceTime(1000);
      advanceTime(1500);
      slow.resolve();
      await flushPromises();

      expect(callback).toHaveBeenCalledTimes(1);
      expect(delays()).toEqual([1000, 0]);
    });
  });

  describe("with an async callback", () => {
    // Each call returns a promise that the test settles through call(n)
    function asyncCallback() {
      const calls: Deferred<void>[] = [];
      const callback = vi.fn(() => {
        const pending = deferred();
        calls.push(pending);
        return pending.promise;
      });
      const call = (n: number): Deferred<void> => {
        const pending = calls[n - 1];
        if (!pending) throw new Error(`call ${n} was not made`);
        return pending;
      };
      return { callback, call };
    }

    test("should not start a call while the previous promise is pending, and start it as soon as that promise settles after ms", async () => {
      const { callback, call } = asyncCallback();
      fixedRepeater({ callback, ms: 1000, times: 3 });

      advanceTime(1000);
      expect(callback).toHaveBeenCalledTimes(1);

      // No overlap: while the promise is pending, no call and no timer
      advanceTime(10000);
      await flushPromises();
      expect(callback).toHaveBeenCalledTimes(1);
      expect(pendingTimers()).toBe(0);

      // ms passed long ago, so the next call starts right away
      call(1).resolve();
      await flushPromises();
      advanceTime(0);
      expect(callback).toHaveBeenCalledTimes(2);
    });

    test("should start the next call ms after the previous one started when its promise settles within ms", async () => {
      const { callback, call } = asyncCallback();
      fixedRepeater({ callback, ms: 1000, times: 3 });

      advanceTime(1000);
      advanceTime(400);
      call(1).resolve();
      await flushPromises();

      advanceTime(599);
      expect(callback).toHaveBeenCalledTimes(1);
      advanceTime(1);
      expect(callback).toHaveBeenCalledTimes(2);
    });

    test("should resolve with the number of calls once the last promise settles", async () => {
      const { callback, call } = asyncCallback();
      const state = trackPromise(
        fixedRepeater({ callback, ms: 1000, times: 2 }).promise
      );

      advanceTime(1000);
      call(1).resolve();
      await flushPromises();
      advanceTime(1000);
      await flushPromises();
      expect(callback).toHaveBeenCalledTimes(2);
      expect(state()).toEqual({ status: "pending" });

      call(2).resolve();
      await flushPromises();
      expect(state()).toEqual({ status: "fulfilled", value: 2 });
      expect(pendingTimers()).toBe(0);
    });

    test("should reject and stop repeating if the promise rejects", async () => {
      const error = new Error("boom");
      const callback = vi.fn(() => Promise.reject(error));
      const { promise } = fixedRepeater({ callback, ms: 1000, times: 5 });
      const state = trackPromise(promise);

      advanceTime(1000);
      await flushPromises();
      expect(state().status).toBe("rejected");
      await expect(promise).rejects.toBe(error);

      advanceTime(10000);
      await flushPromises();
      expect(callback).toHaveBeenCalledTimes(1);
      expect(pendingTimers()).toBe(0);
    });

    test("should reject if the promise of the last call rejects", async () => {
      const error = new Error("boom");
      const callback = vi.fn(() => Promise.reject(error));
      const { promise } = fixedRepeater({ callback, ms: 1000, times: 1 });
      const state = trackPromise(promise);

      advanceTime(1000);
      await flushPromises();
      expect(state().status).toBe("rejected");
      await expect(promise).rejects.toBe(error);
    });

    test("should reject and stop repeating if the promise of a middle call rejects", async () => {
      const error = new Error("boom");
      const { callback, call } = asyncCallback();
      const { promise } = fixedRepeater({ callback, ms: 1000, times: 3 });
      const state = trackPromise(promise);

      advanceTime(1000);
      call(1).resolve();
      await flushPromises();
      advanceTime(1000);
      call(2).reject(error);
      await flushPromises();

      expect(state().status).toBe("rejected");
      await expect(promise).rejects.toBe(error);
      advanceTime(10000);
      expect(callback).toHaveBeenCalledTimes(2);
      expect(pendingTimers()).toBe(0);
    });

    test("should resolve right away and not call again if cancel is called while a promise is pending", async () => {
      const { callback, call } = asyncCallback();
      const { promise, cancel } = fixedRepeater({ callback, ms: 1000, times: 3 });
      const state = trackPromise(promise);

      advanceTime(1000);
      cancel();
      await flushPromises();
      expect(state()).toEqual({ status: "fulfilled", value: 1 });

      call(1).resolve();
      await flushPromises();
      advanceTime(10000);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(pendingTimers()).toBe(0);
    });

    test("should ignore a rejection that arrives after cancel", async () => {
      const { callback, call } = asyncCallback();
      const { promise, cancel } = fixedRepeater({ callback, ms: 1000, times: 3 });

      advanceTime(1000);
      cancel();
      call(1).reject(new Error("late"));
      await flushPromises();
      advanceTime(10000);

      await expect(promise).resolves.toBe(1);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(pendingTimers()).toBe(0);
    });

    test("should resolve with the current count if an async callback cancels before returning", async () => {
      const late = deferred();
      let calls = 0;
      const callback = vi.fn(() => {
        calls++;
        if (calls === 2) {
          repeater.cancel();
          return late.promise;
        }
        return Promise.resolve();
      });
      const repeater = fixedRepeater({ callback, ms: 1000, times: 3 });
      const state = trackPromise(repeater.promise);

      advanceTime(1000);
      await flushPromises();
      advanceTime(1000);
      await flushPromises();
      expect(state()).toEqual({ status: "fulfilled", value: 2 });

      // The promise of the cancelled call settling later changes nothing
      late.resolve();
      await flushPromises();
      advanceTime(10000);
      expect(callback).toHaveBeenCalledTimes(2);
      expect(pendingTimers()).toBe(0);
      expect(state()).toEqual({ status: "fulfilled", value: 2 });
    });

    test("should ignore the rejection of an async callback that cancels and then throws", async () => {
      const callback = vi.fn(async () => {
        repeater.cancel();
        throw new Error("after cancel");
      });
      const repeater = fixedRepeater({ callback, ms: 1000, times: 3 });
      const state = trackPromise(repeater.promise);

      advanceTime(1000);
      await flushPromises();
      advanceTime(10000);

      expect(state()).toEqual({ status: "fulfilled", value: 1 });
      expect(callback).toHaveBeenCalledTimes(1);
      expect(pendingTimers()).toBe(0);
    });
  });

  describe("with a custom thenable", () => {
    // Not a native promise: a plain object with a then method, settled by hand
    function manualThenable() {
      let attached:
        | { fulfill: (value: unknown) => void; reject: (reason: unknown) => void }
        | undefined;
      const thenable = {
        then(
          fulfill: (value: unknown) => void,
          reject: (reason: unknown) => void
        ) {
          attached = { fulfill, reject };
        },
      };
      const handlers = () => {
        if (!attached) throw new Error("then was not called");
        return attached;
      };
      return {
        thenable,
        fulfill: () => handlers().fulfill(undefined),
        reject: (reason: unknown) => handlers().reject(reason),
      };
    }

    test("should wait for a custom thenable to settle", async () => {
      const thenables: ReturnType<typeof manualThenable>[] = [];
      const callback = vi.fn(() => {
        const next = manualThenable();
        thenables.push(next);
        return next.thenable;
      });
      const { promise } = fixedRepeater({ callback, ms: 1000, times: 2 });
      const state = trackPromise(promise);

      advanceTime(1000);
      await flushPromises();
      advanceTime(5000);
      await flushPromises();
      expect(callback).toHaveBeenCalledTimes(1);
      expect(pendingTimers()).toBe(0);

      thenables[0]?.fulfill();
      await flushPromises();
      advanceTime(1000);
      await flushPromises();
      expect(callback).toHaveBeenCalledTimes(2);
      expect(state()).toEqual({ status: "pending" });

      thenables[1]?.fulfill();
      await flushPromises();
      expect(state()).toEqual({ status: "fulfilled", value: 2 });
      expect(pendingTimers()).toBe(0);
    });

    test("should reject and stop repeating with the reason of a custom thenable", async () => {
      const error = new Error("boom");
      const thenable = manualThenable();
      const callback = vi.fn(() => thenable.thenable);
      const { promise } = fixedRepeater({ callback, ms: 1000, times: 3 });
      const state = trackPromise(promise);

      advanceTime(1000);
      await flushPromises();
      thenable.reject(error);
      await flushPromises();

      expect(state().status).toBe("rejected");
      await expect(promise).rejects.toBe(error);
      advanceTime(10000);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(pendingTimers()).toBe(0);
    });

    test("should follow a custom thenable only once even if it calls back twice", async () => {
      const callback = vi.fn(() => ({
        then(fulfill: (value?: unknown) => void) {
          fulfill();
          fulfill();
        },
      }));
      const { promise } = fixedRepeater({ callback, ms: 1000, times: 3 });

      advanceTime(1000);
      await flushPromises();
      expect(pendingTimers()).toBe(1);

      advanceTime(1000);
      await flushPromises();
      expect(callback).toHaveBeenCalledTimes(2);
      expect(pendingTimers()).toBe(1);

      advanceTime(1000);
      await flushPromises();
      await expect(promise).resolves.toBe(3);
      expect(callback).toHaveBeenCalledTimes(3);
      expect(pendingTimers()).toBe(0);
    });

    test("should reject with the error a custom thenable throws from then", async () => {
      const error = new Error("then failed");
      const callback = vi.fn(() => ({
        then(): never {
          throw error;
        },
      }));
      const { promise } = fixedRepeater({ callback, ms: 1000, times: 3 });
      const state = trackPromise(promise);

      advanceTime(1000);
      await flushPromises();

      expect(state().status).toBe("rejected");
      await expect(promise).rejects.toBe(error);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(pendingTimers()).toBe(0);
    });
  });

  describe("props", () => {
    test.each<readonly [string, unknown]>([["undefined", undefined], ...NOT_PROPS])(
      "should throw a TypeError if props is %s",
      (_label, props) => {
        expectError(() => callFixedRepeater(props), TypeError, PROPS_ERROR);
      }
    );

    test("should throw a TypeError if called without props", () => {
      expectError(() => callFixedRepeater(), TypeError, PROPS_ERROR);
    });

    test("should accept an empty object as props and then check callback", () => {
      expectError(() => callFixedRepeater({}), TypeError, CALLBACK_ERROR);
    });

    test("should accept props without a prototype", async () => {
      const callback = vi.fn();
      const props = Object.assign(Object.create(null), {
        callback,
        ms: 1000,
        times: 2,
      });
      const { promise } = fixedRepeater(props);
      advanceTime(2000);
      expect(callback).toHaveBeenCalledTimes(2);
      await expect(promise).resolves.toBe(2);
    });

    test("should read the fields from getters of a class instance", async () => {
      const callback = vi.fn();
      class Job {
        get callback() {
          return callback;
        }
        get ms() {
          return 1000;
        }
        get times() {
          return 2;
        }
      }
      const { promise } = fixedRepeater(new Job());
      advanceTime(2000);
      expect(callback).toHaveBeenCalledTimes(2);
      await expect(promise).resolves.toBe(2);
    });
  });

  describe("callback", () => {
    test.each<readonly [string, unknown]>([
      ["undefined", undefined],
      ["null", null],
      ["a string", "fn"],
      ["an object", {}],
      ["a thenable", { then() {} }],
    ])("should throw a TypeError if callback is %s", (_label, callback) => {
      expectError(
        () => callFixedRepeater({ callback, ms: 1000, times: 3 }),
        TypeError,
        CALLBACK_ERROR
      );
    });
  });

  describe("ms", () => {
    test.each<readonly [string, unknown]>([
      ["a numeric string", "1000"],
      ["null", null],
      ["a boolean", true],
      ["a bigint", 1000n],
      ["undefined", undefined],
    ])("should throw a TypeError if ms is %s", (_label, ms) => {
      expectError(
        () => callFixedRepeater({ callback: () => {}, ms, times: 3 }),
        TypeError,
        MS_ERROR
      );
    });

    // Above 2^31 - 1, setTimeout would silently fire after 1 ms
    test.each([NaN, Infinity, -Infinity, 0, -0, -1, 2147483648])(
      "should throw a RangeError if ms is %o",
      (ms) => {
        expectError(
          () => fixedRepeater({ callback: () => {}, ms, times: 3 }),
          RangeError,
          MS_ERROR
        );
      }
    );

    test.each([0.5, 1, 2147483647])("should accept ms %o", (ms) => {
      expect(() => fixedRepeater({ callback: () => {}, ms, times: 3 })).not.toThrow();
    });
  });

  describe("times", () => {
    test.each<readonly [string, unknown]>([
      ["a numeric string", "3"],
      ["null", null],
      ["undefined", undefined],
    ])("should throw a TypeError if times is %s", (_label, times) => {
      expectError(
        () => callFixedRepeater({ callback: () => {}, ms: 1000, times }),
        TypeError,
        TIMES_ERROR
      );
    });

    // NaN used to be accepted and made the repeater run forever. So did an
    // integer above Number.MAX_SAFE_INTEGER: the call count stops growing at
    // 2^53 (2^53 + 1 === 2^53), so it would never reach times
    test.each([NaN, Infinity, -Infinity, 2.5, 0, -0, -3, 2 ** 53, 2 ** 53 + 2, 1e300])(
      "should throw a RangeError if times is %o",
      (times) => {
        expectError(
          () => fixedRepeater({ callback: () => {}, ms: 1000, times }),
          RangeError,
          TIMES_ERROR
        );
      }
    );

    test.each([1, Number.MAX_SAFE_INTEGER])("should accept times %o", async (times) => {
      const callback = vi.fn();
      const { promise, cancel } = fixedRepeater({ callback, ms: 1000, times });
      advanceTime(1000);
      cancel();
      expect(callback).toHaveBeenCalledTimes(1);
      await expect(promise).resolves.toBe(1);
    });
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown, new (message?: string) => Error, string]>([
      ["props before the fields", Object.assign(() => {}, { ms: "x" }), TypeError, PROPS_ERROR],
      ["callback before ms and times", { callback: "x", ms: "y", times: "z" }, TypeError, CALLBACK_ERROR],
      ["ms before times", { callback: () => {}, ms: "y", times: "z" }, TypeError, MS_ERROR],
      ["the range of ms before times", { callback: () => {}, ms: -1, times: "z" }, RangeError, MS_ERROR],
      // signal comes last, so no input that failed before changes its error
      ["callback before signal", { callback: "x", ms: 1000, times: 3, signal: null }, TypeError, CALLBACK_ERROR],
      ["ms before signal", { callback: () => {}, ms: 0, times: 3, signal: null }, RangeError, MS_ERROR],
      ["times before signal", { callback: () => {}, ms: 1000, times: 0, signal: null }, RangeError, TIMES_ERROR],
    ])("should report %s", (_label, props, type, message) => {
      expectError(() => callFixedRepeater(props), type, message);
    });

    test("should throw synchronously, without starting any timer", () => {
      expectError(
        () => fixedRepeater({ callback: () => {}, ms: 1000, times: 0 }),
        RangeError,
        TIMES_ERROR
      );
      expect(pendingTimers()).toBe(0);
    });
  });

  describe("signal", () => {
    test.each(NOT_SIGNALS)("should throw a TypeError if signal is %s", (_label, signal) => {
      expectError(
        () => callFixedRepeater({ callback: () => {}, ms: 1000, times: 3, signal }),
        TypeError,
        SIGNAL_ERROR
      );
    });

    test("should behave as without a signal when signal is undefined", async () => {
      const callback = vi.fn();
      const { promise } = fixedRepeater({ callback, ms: 1000, times: 2, signal: undefined });
      advanceTime(2000);
      await expect(promise).resolves.toBe(2);
    });

    test("should add no listener and start no timer when another prop is invalid", () => {
      const signal = fakeSignal();
      expectError(
        () => callFixedRepeater({ callback: () => {}, ms: 1000, times: 0, signal }),
        RangeError,
        TIMES_ERROR
      );
      expect(signal.added()).toBe(0);
      expect(pendingTimers()).toBe(0);
    });

    describe.each(SIGNAL_KINDS)("with %s", (_label, create) => {
      test("should resolve with the count when times is reached, and remove its listener", async () => {
        const { signal, listeners } = create();
        const callback = vi.fn();
        const state = trackPromise(fixedRepeater({ callback, ms: 1000, times: 3, signal }).promise);
        expect(listeners()).toBe(1);

        advanceTime(3000);
        await flushPromises();

        expect(state()).toEqual({ status: "fulfilled", value: 3 });
        expect(listeners()).toBe(0);
      });

      test("should resolve with the count on cancel, remove its listener and ignore a later abort", async () => {
        const { signal, abort, listeners } = create();
        const callback = vi.fn();
        const { promise, cancel } = fixedRepeater({ callback, ms: 1000, times: 5, signal });
        const state = trackPromise(promise);

        advanceTime(2000);
        cancel();
        expect(listeners()).toBe(0);
        abort(new Error("late"));
        await flushPromises();

        expect(state()).toEqual({ status: "fulfilled", value: 2 });
      });

      test("should reject with the error when the callback throws, and remove its listener", async () => {
        const { signal, listeners } = create();
        const error = new Error("callback failed");
        const callback = vi.fn(() => {
          throw error;
        });
        const state = trackPromise(fixedRepeater({ callback, ms: 1000, times: 3, signal }).promise);

        advanceTime(1000);
        await flushPromises();

        expect(rejectionOf(state())).toBe(error);
        expect(listeners()).toBe(0);
      });

      test("should reject with the error when the callback's promise rejects, and remove its listener", async () => {
        const { signal, listeners } = create();
        const error = new Error("async callback failed");
        const callback = vi.fn(() => Promise.reject(error));
        const state = trackPromise(fixedRepeater({ callback, ms: 1000, times: 3, signal }).promise);

        advanceTime(1000);
        await flushPromises();

        expect(rejectionOf(state())).toBe(error);
        expect(listeners()).toBe(0);
      });

      test("should reject with the reason, never calling the callback, when aborted before the first call", async () => {
        const { signal, abort, listeners } = create();
        const reason = new Error("stopped");
        const callback = vi.fn();
        const state = trackPromise(fixedRepeater({ callback, ms: 1000, times: 3, signal }).promise);

        advanceTime(999);
        abort(reason);
        await flushPromises();
        advanceTime(10000);

        expect(rejectionOf(state())).toBe(reason);
        expect(callback).not.toHaveBeenCalled();
        expect(pendingTimers()).toBe(0);
        expect(listeners()).toBe(0);
      });

      test("should reject with the reason and make no further call when aborted between calls", async () => {
        const { signal, abort, listeners } = create();
        const reason = new Error("stopped");
        const callback = vi.fn();
        const state = trackPromise(fixedRepeater({ callback, ms: 1000, times: 5, signal }).promise);

        advanceTime(2500);
        abort(reason);
        await flushPromises();
        advanceTime(10000);

        expect(rejectionOf(state())).toBe(reason);
        expect(callback).toHaveBeenCalledTimes(2);
        expect(pendingTimers()).toBe(0);
        expect(listeners()).toBe(0);
      });

      test("should reject with the reason and make no further call when a sync callback aborts", async () => {
        const { signal, abort, listeners } = create();
        const reason = new Error("stopped inside");
        let calls = 0;
        const callback = vi.fn(() => {
          calls++;
          if (calls === 2) abort(reason);
        });
        const state = trackPromise(fixedRepeater({ callback, ms: 1000, times: 5, signal }).promise);

        advanceTime(10000);
        await flushPromises();

        expect(rejectionOf(state())).toBe(reason);
        expect(callback).toHaveBeenCalledTimes(2);
        expect(pendingTimers()).toBe(0);
        expect(listeners()).toBe(0);
      });

      test("should reject with the reason, not the error, when a sync callback aborts and then throws", async () => {
        const { signal, abort } = create();
        const reason = new Error("stopped inside");
        const callback = vi.fn(() => {
          abort(reason);
          throw new Error("after abort");
        });
        const state = trackPromise(fixedRepeater({ callback, ms: 1000, times: 5, signal }).promise);

        advanceTime(1000);
        await flushPromises();

        expect(rejectionOf(state())).toBe(reason);
      });

      test("should reject at once when aborted while the callback's promise is pending, and ignore that promise", async () => {
        const { signal, abort, listeners } = create();
        const reason = new Error("stopped");
        const pending = deferred();
        const callback = vi.fn(() => pending.promise);
        const state = trackPromise(fixedRepeater({ callback, ms: 1000, times: 5, signal }).promise);

        advanceTime(1000);
        expect(callback).toHaveBeenCalledTimes(1);

        // The pending promise is not awaited
        abort(reason);
        await flushPromises();
        expect(rejectionOf(state())).toBe(reason);
        expect(pendingTimers()).toBe(0);
        expect(listeners()).toBe(0);

        // Its later rejection changes nothing and starts no call
        pending.reject(new Error("late"));
        await flushPromises();
        advanceTime(10000);
        expect(rejectionOf(state())).toBe(reason);
        expect(callback).toHaveBeenCalledTimes(1);
        expect(pendingTimers()).toBe(0);
      });

      test("should make no further call when the pending promise resolves after the abort", async () => {
        const { signal, abort } = create();
        const pending = deferred();
        const callback = vi.fn(() => pending.promise);
        const state = trackPromise(fixedRepeater({ callback, ms: 1000, times: 5, signal }).promise);

        advanceTime(1000);
        abort("stop");
        pending.resolve();
        await flushPromises();
        advanceTime(10000);

        expect(rejectionOf(state())).toBe("stop");
        expect(callback).toHaveBeenCalledTimes(1);
        expect(pendingTimers()).toBe(0);
      });

      test("should return a rejected promise, without throwing, calling the callback, starting a timer or adding a listener, when the signal is already aborted", async () => {
        const { signal, abort, listeners } = create();
        const reason = new Error("already");
        abort(reason);
        const callback = vi.fn();

        const { promise, cancel } = fixedRepeater({ callback, ms: 1000, times: 3, signal });
        const state = trackPromise(promise);
        await flushPromises();

        expect(rejectionOf(state())).toBe(reason);
        expect(pendingTimers()).toBe(0);
        expect(listeners()).toBe(0);

        // cancel does nothing, and no call ever happens
        cancel();
        advanceTime(10000);
        await flushPromises();
        expect(rejectionOf(state())).toBe(reason);
        expect(callback).not.toHaveBeenCalled();
      });

      test("should stay resolved when aborted after times is reached", async () => {
        const { signal, abort } = create();
        const state = trackPromise(fixedRepeater({ callback: () => {}, ms: 1000, times: 2, signal }).promise);

        advanceTime(2000);
        abort(new Error("late"));
        await flushPromises();

        expect(state()).toEqual({ status: "fulfilled", value: 2 });
      });

      test("should leave no listener after many repeaters on one signal, however they end", async () => {
        const { signal, abort, listeners } = create();
        const done = Array.from({ length: 20 }, () =>
          trackPromise(fixedRepeater({ callback: () => {}, ms: 100, times: 2, signal }).promise)
        );
        const failed = Array.from({ length: 20 }, () =>
          trackPromise(
            fixedRepeater({
              callback: () => {
                throw new Error("failed");
              },
              ms: 100,
              times: 2,
              signal,
            }).promise
          )
        );
        const cancelled = Array.from({ length: 20 }, () =>
          fixedRepeater({ callback: () => {}, ms: 100, times: 50, signal })
        );
        const aborted = Array.from({ length: 20 }, () =>
          trackPromise(fixedRepeater({ callback: () => {}, ms: 100, times: 50, signal }).promise)
        );
        expect(listeners()).toBe(80);

        advanceTime(200);
        cancelled.forEach((repeater) => repeater.cancel());
        await flushPromises();
        expect(listeners()).toBe(20);

        abort("stop");
        await flushPromises();
        expect(listeners()).toBe(0);
        expect(done.map((state) => state().status)).toEqual(Array(20).fill("fulfilled"));
        expect([...failed, ...aborted].map((state) => state().status)).toEqual(Array(40).fill("rejected"));
      });
    });

    describe("abort reason", () => {
      test.each(REASONS)("should reject with the reason as it is when it is %s", async (_label, reason) => {
        const signal = fakeSignal();
        const state = trackPromise(fixedRepeater({ callback: () => {}, ms: 1000, times: 3, signal }).promise);
        signal.abort(reason);
        await flushPromises();
        expect(rejectionOf(state())).toBe(reason);
      });

      test("should reject with the signal's own reason after abort() without an argument", async () => {
        const controller = new AbortController();
        const state = trackPromise(
          fixedRepeater({ callback: () => {}, ms: 1000, times: 3, signal: controller.signal }).promise
        );
        controller.abort();
        await flushPromises();
        expect(rejectionOf(state())).toBe(controller.signal.reason);
      });

      test.each<readonly [string, (signal: FakeSignal) => void]>([
        ["without a reason", (signal) => signal.abort()],
        ["with an undefined reason", (signal) => signal.abort(undefined)],
      ])("should reject with an AbortError when a signal aborts %s", async (_label, abort) => {
        const signal = fakeSignal();
        const state = trackPromise(fixedRepeater({ callback: () => {}, ms: 1000, times: 3, signal }).promise);
        abort(signal);
        await flushPromises();
        expectAbortError(rejectionOf(state()));
      });

      test("should reject with an AbortError when the signal was already aborted without a reason", async () => {
        const signal = fakeSignal();
        signal.abort();
        const state = trackPromise(fixedRepeater({ callback: () => {}, ms: 1000, times: 3, signal }).promise);
        await flushPromises();
        expectAbortError(rejectionOf(state()));
      });
    });
  });
});
