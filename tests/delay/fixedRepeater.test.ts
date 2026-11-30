import { deferred, type Deferred } from "../helpers/deferred";
import { expectError } from "../helpers/errors";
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

const MS_ERROR = "ms must be a positive number (at most 2147483647)";
const TIMES_ERROR = "times must be a positive integer";

describe("fixedRepeater", () => {
  useFakeTimers();

  test("should call the callback the specified number of times with the specified delay", async () => {
    const callback = jest.fn();
    const { promise } = fixedRepeater({ callback, ms: 1000, times: 3 });
    advanceTime(3000);
    expect(callback).toHaveBeenCalledTimes(3);
    await expect(promise).resolves.toBe(3);
  });

  test("should call the callback with the specified delay", async () => {
    const callback = jest.fn();
    const { promise } = fixedRepeater({ callback, ms: 1000, times: 3 });
    advanceTime(1000);
    expect(callback).toHaveBeenCalledTimes(1);
    advanceTime(1000);
    expect(callback).toHaveBeenCalledTimes(2);
    advanceTime(1000);
    expect(callback).toHaveBeenCalledTimes(3);
    await expect(promise).resolves.toBe(3);
  });

  test("should call the callback once and resolve with 1 when times is 1", async () => {
    const callback = jest.fn();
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
    const callback = jest.fn();
    fixedRepeater({ callback, ms: 1000, times: 2 });
    advanceTime(10000);
    expect(callback).toHaveBeenCalledTimes(2);
    expect(pendingTimers()).toBe(0);
  });

  test("should resolve early if cancel is called", async () => {
    const callback = jest.fn();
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
      const callback = jest.fn(() => {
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
    const callback = jest.fn(() => {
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
    const callback = jest.fn();
    const { promise, cancel } = fixedRepeater({ callback, ms: 1000, times: 3 });
    advanceTime(999);
    cancel();
    expect(pendingTimers()).toBe(0);
    advanceTime(10000);
    expect(callback).not.toHaveBeenCalled();
    await expect(promise).resolves.toBe(0);
  });

  test("should not call the callback again after cancel", () => {
    const callback = jest.fn();
    const { cancel } = fixedRepeater({ callback, ms: 1000, times: 5 });
    advanceTime(1000);
    cancel();
    advanceTime(10000);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(pendingTimers()).toBe(0);
  });

  test("should ignore cancel after all repetitions are done", async () => {
    const callback = jest.fn();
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
    const callback = jest.fn(() => {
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
    const callback = jest.fn(() => {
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
    "should treat a callback returning %p as synchronous",
    async (value) => {
      const callback = jest.fn(() => value);
      const { promise } = fixedRepeater({ callback, ms: 1000, times: 3 });
      advanceTime(3000);
      expect(callback).toHaveBeenCalledTimes(3);
      await expect(promise).resolves.toBe(3);
    }
  );

  test("should reject and stop repeating if reading then from the returned value throws", async () => {
    // A revoked Proxy, for example, throws on any property read
    const error = new Error("then getter");
    const callback = jest.fn(() => ({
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
      const callback = jest.fn(() => {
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
      const callback = jest.fn(async () => {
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
      const callback = jest.fn(() => {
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
      const callback = jest.fn(() => shiftClock(700));
      fixedRepeater({ callback, ms: 500, times: 3 });

      advanceTime(10000);

      expect(callback).toHaveBeenCalledTimes(3);
      expect(delays()).toEqual([500, 0, 0]);
    });

    test("should never ask setTimeout for a negative delay when an async call takes longer than ms", async () => {
      const delays = recordTimeoutDelays();
      const slow = deferred();
      const callback = jest.fn(() => slow.promise);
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
      const callback = jest.fn(() => {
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
      const callback = jest.fn(() => Promise.reject(error));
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
      const callback = jest.fn(() => Promise.reject(error));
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
      const callback = jest.fn(() => {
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
      const callback = jest.fn(async () => {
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
      const callback = jest.fn(() => {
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
      const callback = jest.fn(() => thenable.thenable);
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
      const callback = jest.fn(() => ({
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
      const callback = jest.fn(() => ({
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

  test("should throw an error if callback is not a function", () => {
    expectError(
      () =>
        fixedRepeater({ callback: "not a function" as any, ms: 1000, times: 3 }),
      Error,
      "callback must be a function"
    );
  });

  test.each([-1000, 0, NaN, "1000"])("should throw an error if ms is %p", (ms) => {
    expectError(
      () => fixedRepeater({ callback: () => {}, ms: ms as number, times: 3 }),
      Error,
      MS_ERROR
    );
  });

  test("should throw an error if ms exceeds the maximum timer delay", () => {
    expectError(
      () => fixedRepeater({ callback: () => {}, ms: 2147483648, times: 3 }),
      Error,
      MS_ERROR
    );
    expectError(
      () => fixedRepeater({ callback: () => {}, ms: Infinity, times: 3 }),
      Error,
      MS_ERROR
    );
  });

  // NaN used to be accepted and made the repeater run forever
  test.each([-3, 0, 2.5, NaN, Infinity, "3"])(
    "should throw an error if times is %p",
    (times) => {
      expectError(
        () =>
          fixedRepeater({ callback: () => {}, ms: 1000, times: times as number }),
        Error,
        TIMES_ERROR
      );
    }
  );
});
