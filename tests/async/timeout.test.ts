import { describe, expect, test, vi } from "vitest";
import { deferred } from "../helpers/deferred";
import { expectError } from "../helpers/errors";
import { NOT_PROPS, withAnyArgs } from "../helpers/props";
import {
  NOT_SIGNALS,
  REASONS,
  SIGNAL_ERROR,
  SIGNAL_KINDS,
  expectAbortError,
  fakeSignal,
  rejectionOf,
} from "../helpers/signals";
import { async } from "../helpers/subject";
import {
  advanceTimeAsync,
  drainMicrotasks,
  expectNoUnhandledRejection,
  pendingTimers,
  trackPromise,
  useFakeTimers,
} from "../helpers/timers";

// Read at each call, so a missing function fails each test, not the whole file
const timeout = ((...args: Parameters<typeof async.timeout>) => async.timeout(...args)) as typeof async.timeout;
const callTimeout = withAnyArgs(timeout);

const PROPS_ERROR = "props must be an object";
const TASK_ERROR = "task must be a function";
const MS_ERROR = "ms must be a positive number (at most 2147483647)";

type ErrorClass = new (message?: string) => Error;

/**
 * Assert that `reason` is the error of a timeout of `ms`: an Error (exactly,
 * not a subclass) named "TimeoutError", with the message that gives the ms.
 */
function expectTimeoutError(reason: unknown, ms: number): void {
  const error = reason as { constructor?: unknown; name?: unknown; message?: unknown } | null;
  expect({ type: error?.constructor, name: error?.name, message: error?.message }).toEqual({
    type: Error,
    name: "TimeoutError",
    message: `This operation timed out after ${ms} ms`,
  });
}

/** A task the test settles by hand, which keeps the signal it was given. */
function manualTask<T = string>() {
  const work = deferred<T>();
  const task = vi.fn((signal: async.TaskSignal) => {
    received.signal = signal;
    return work.promise;
  });
  const received: { signal?: async.TaskSignal } = {};
  return { task, work, received };
}

describe("timeout", () => {
  useFakeTimers();

  describe("when the task settles in time", () => {
    test("should call the task once, synchronously, with a signal that is not aborted", () => {
      const { task, received } = manualTask();
      trackPromise(timeout({ task, ms: 1000 }));
      expect(task).toHaveBeenCalledTimes(1);
      expect(received.signal).toBeInstanceOf(AbortSignal);
      expect(received.signal?.aborted).toBe(false);
    });

    test("should resolve with the task's value, clear the timer and leave the task's signal alone", async () => {
      const { task, work, received } = manualTask();
      const state = trackPromise(timeout({ task, ms: 1000 }));
      await advanceTimeAsync(500);
      work.resolve("done");
      await drainMicrotasks();
      expect(state()).toEqual({ status: "fulfilled", value: "done" });
      expect(pendingTimers()).toBe(0);
      expect(received.signal?.aborted).toBe(false);

      await advanceTimeAsync(1000);
      expect(state()).toEqual({ status: "fulfilled", value: "done" });
      expect(received.signal?.aborted).toBe(false);
    });

    test("should reject with the task's error, as it came, and clear the timer", async () => {
      const { task, work, received } = manualTask();
      const error = new Error("task failed");
      const state = trackPromise(timeout({ task, ms: 1000 }));
      work.reject(error);
      await drainMicrotasks();
      expect(rejectionOf(state())).toBe(error);
      expect(pendingTimers()).toBe(0);
      expect(received.signal?.aborted).toBe(false);
    });

    test("should reject, not throw, when the task throws synchronously", async () => {
      const error = new Error("thrown");
      let promise: Promise<unknown> | undefined;
      expect(() => {
        promise = timeout({
          task: () => {
            throw error;
          },
          ms: 1000,
        });
      }).not.toThrow();
      const state = trackPromise(promise as Promise<unknown>);
      await drainMicrotasks();
      expect(rejectionOf(state())).toBe(error);
      expect(pendingTimers()).toBe(0);
    });

    const notThenables: ReadonlyArray<readonly [string, unknown]> = [
      ["undefined", undefined],
      ["0", 0],
      ["an object whose then is not a function", { then: 1 }],
    ];
    test.each(notThenables)("should resolve at once with %s, a value that is not a thenable", async (_label, value) => {
      const state = trackPromise(timeout({ task: () => value, ms: 1000 }));
      await drainMicrotasks();
      const result = state();
      expect(result.status).toBe("fulfilled");
      expect(result.status === "fulfilled" && result.value).toBe(value);
      expect(pendingTimers()).toBe(0);
    });

    test("should wait for a bare thenable", async () => {
      const thenable = {
        then(resolve: (value: number) => void) {
          setTimeout(() => resolve(7), 50);
        },
      } as unknown as PromiseLike<number>;
      const state = trackPromise(timeout({ task: () => thenable, ms: 1000 }));
      await advanceTimeAsync(50);
      expect(state()).toEqual({ status: "fulfilled", value: 7 });
      expect(pendingTimers()).toBe(0);
    });

    test("should reject with the error of a then that throws when read", async () => {
      const error = new Error("then getter");
      const state = trackPromise(
        timeout({
          task: () =>
            ({
              get then(): never {
                throw error;
              },
            }) as unknown as PromiseLike<number>,
          ms: 1000,
        })
      );
      await drainMicrotasks();
      expect(rejectionOf(state())).toBe(error);
      expect(pendingTimers()).toBe(0);
    });
  });

  describe("when the time runs out", () => {
    test.each([1, 0.5, 1500, 2147483647])("should reject with a TimeoutError after %o ms, not before", async (ms) => {
      const { task } = manualTask();
      const state = trackPromise(timeout({ task, ms }));
      if (ms > 1) {
        await advanceTimeAsync(Math.ceil(ms) - 1);
        expect(state().status).toBe("pending");
      }
      await advanceTimeAsync(1);
      expectTimeoutError(rejectionOf(state()), ms);
      expect(pendingTimers()).toBe(0);
    });

    test("should abort the task's signal with the same error, before it rejects", async () => {
      const { task, received } = manualTask();
      let abortedWhenRejected: boolean | undefined;
      const promise = timeout({ task, ms: 100 });
      promise.catch(() => {
        abortedWhenRejected = received.signal?.aborted;
      });
      const state = trackPromise(promise);
      await advanceTimeAsync(100);

      const reason = rejectionOf(state());
      expectTimeoutError(reason, 100);
      expect(abortedWhenRejected).toBe(true);
      expect(received.signal?.reason).toBe(reason);
    });

    test("should give each call its own error", async () => {
      const first = trackPromise(timeout({ task: manualTask().task, ms: 100 }));
      const second = trackPromise(timeout({ task: manualTask().task, ms: 100 }));
      await advanceTimeAsync(100);
      expect(rejectionOf(first())).not.toBe(rejectionOf(second()));
    });

    test("should ignore a task that settles afterwards, without an unhandled rejection", async () => {
      const rejecting = manualTask();
      const resolving = manualTask();
      const rejected = trackPromise(timeout({ task: rejecting.task, ms: 100 }));
      const resolved = trackPromise(timeout({ task: resolving.task, ms: 100 }));
      await advanceTimeAsync(100);

      await expectNoUnhandledRejection(() => rejecting.work.reject(new Error("too late")));
      resolving.work.resolve("too late");
      await drainMicrotasks();
      expectTimeoutError(rejectionOf(rejected()), 100);
      expectTimeoutError(rejectionOf(resolved()), 100);
    });
  });

  // Always with the async clock: Node.js runs promise callbacks between two
  // timers due at the same time, and so does advanceTimersByTimeAsync. The
  // timer starts before the task is called, so the deadline counts from the
  // call to timeout
  describe("race between the task and the timer", () => {
    test("should time out when the task's own timer has the same ms, since the deadline starts first", async () => {
      let taskSignal: async.TaskSignal | undefined;
      const state = trackPromise(
        timeout({
          task: (signal) => {
            taskSignal = signal;
            return new Promise<string>((resolve) => setTimeout(() => resolve("task"), 100));
          },
          ms: 100,
        })
      );
      await advanceTimeAsync(100);
      expectTimeoutError(rejectionOf(state()), 100);
      expect(taskSignal?.aborted).toBe(true);
      expect(pendingTimers()).toBe(0);
    });

    test("should time out when the task settles from a timer of the same ms scheduled after", async () => {
      const { task, work, received } = manualTask();
      const state = trackPromise(timeout({ task, ms: 100 }));
      setTimeout(() => work.resolve("late"), 100);
      await advanceTimeAsync(100);
      expectTimeoutError(rejectionOf(state()), 100);
      expect(received.signal?.aborted).toBe(true);
    });

    test("should let a task that settles 1 ms before the timer win", async () => {
      const { task, work } = manualTask();
      const state = trackPromise(timeout({ task, ms: 100 }));
      setTimeout(() => work.resolve("just in time"), 99);
      await advanceTimeAsync(100);
      expect(state()).toEqual({ status: "fulfilled", value: "just in time" });
    });
  });

  describe("signal", () => {
    test.each(NOT_SIGNALS)("should throw a TypeError if signal is %s", (_label, signal) => {
      expectError(() => callTimeout({ task: () => 1, ms: 100, signal }), TypeError, SIGNAL_ERROR);
    });

    test("should behave as without a signal when signal is undefined", async () => {
      const state = trackPromise(timeout({ task: () => 1, ms: 100, signal: undefined }));
      await drainMicrotasks();
      expect(state()).toEqual({ status: "fulfilled", value: 1 });
    });

    describe.each(SIGNAL_KINDS)("with %s", (_label, create) => {
      test("should return a rejected promise, without calling the task, starting a timer or adding a listener, when already aborted", async () => {
        const { signal, abort, listeners } = create();
        const reason = new Error("before");
        abort(reason);
        const task = vi.fn();
        let promise: Promise<unknown> | undefined;
        expect(() => {
          promise = timeout({ task, ms: 100, signal });
        }).not.toThrow();
        const state = trackPromise(promise as Promise<unknown>);
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(reason);
        expect(task).not.toHaveBeenCalled();
        expect(pendingTimers()).toBe(0);
        expect(listeners()).toBe(0);
      });

      test("should reject at once with the reason when aborted during the wait, abort the task's signal first, and clean up", async () => {
        const { signal, abort, listeners } = create();
        const { task, work, received } = manualTask();
        const reason = new Error("stopped");
        let abortedWhenRejected: boolean | undefined;
        const promise = timeout({ task, ms: 1000, signal });
        promise.catch(() => {
          abortedWhenRejected = received.signal?.aborted;
        });
        const state = trackPromise(promise);
        await advanceTimeAsync(500);
        abort(reason);
        await drainMicrotasks();

        expect(rejectionOf(state())).toBe(reason);
        expect(abortedWhenRejected).toBe(true);
        expect(received.signal?.reason).toBe(reason);
        expect(pendingTimers()).toBe(0);
        expect(listeners()).toBe(0);

        await expectNoUnhandledRejection(() => work.reject(new Error("late")));
        expect(rejectionOf(state())).toBe(reason);
      });

      test("should reject with the reason when the task aborts the signal synchronously", async () => {
        const { signal, abort, listeners } = create();
        const reason = new Error("aborted by the task");
        const state = trackPromise(
          timeout({
            task: () => {
              abort(reason);
              return new Promise(() => {});
            },
            ms: 1000,
            signal,
          })
        );
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(reason);
        expect(pendingTimers()).toBe(0);
        expect(listeners()).toBe(0);
      });

      test("should remove its listener when the task wins, and ignore a later abort", async () => {
        const { signal, abort, listeners } = create();
        const { task, work, received } = manualTask();
        const state = trackPromise(timeout({ task, ms: 1000, signal }));
        work.resolve("done");
        await drainMicrotasks();
        expect(listeners()).toBe(0);
        abort(new Error("too late"));
        await drainMicrotasks();
        expect(state()).toEqual({ status: "fulfilled", value: "done" });
        expect(received.signal?.aborted).toBe(false);
      });

      test("should remove its listener when the time runs out, and keep the timeout error after a later abort", async () => {
        const { signal, abort, listeners } = create();
        const { task, received } = manualTask();
        const state = trackPromise(timeout({ task, ms: 100, signal }));
        await advanceTimeAsync(100);
        expect(listeners()).toBe(0);
        const reason = rejectionOf(state());
        abort(new Error("too late"));
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(reason);
        expect(received.signal?.reason).toBe(reason);
      });

      test("should leave no listener after many timeouts on one signal, however they end", async () => {
        const { signal, abort, listeners } = create();
        for (let i = 0; i < 10; i++) {
          trackPromise(timeout({ task: () => i, ms: 100, signal }));
          trackPromise(timeout({ task: () => Promise.reject(new Error("no")), ms: 100, signal }));
          trackPromise(timeout({ task: () => new Promise(() => {}), ms: 100, signal }));
        }
        const pending = trackPromise(timeout({ task: () => new Promise(() => {}), ms: 1000, signal }));
        await advanceTimeAsync(100);
        expect(listeners()).toBe(1);
        abort(new Error("end"));
        await drainMicrotasks();
        expect(pending().status).toBe("rejected");
        expect(listeners()).toBe(0);
      });
    });

    describe("abort reason", () => {
      test.each(REASONS)("should reject with the reason as it is when it is %s, and give it to the task's signal", async (_label, reason) => {
        const controller = new AbortController();
        const { task, received } = manualTask();
        const state = trackPromise(timeout({ task, ms: 1000, signal: controller.signal }));
        controller.abort(reason);
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(reason);
        expect(received.signal?.reason).toBe(reason);
      });

      test("should reject with an AbortError, the same one the task's signal gets, when the signal has no reason", async () => {
        const signal = fakeSignal();
        const { task, received } = manualTask();
        const state = trackPromise(timeout({ task, ms: 1000, signal }));
        signal.abort();
        await drainMicrotasks();
        const reason = rejectionOf(state());
        expectAbortError(reason);
        expect(received.signal?.reason).toBe(reason);
      });
    });
  });

  describe("props", () => {
    test.each<readonly [string, unknown]>([["undefined", undefined], ...NOT_PROPS])(
      "should throw a TypeError if props is %s",
      (_label, props) => {
        expectError(() => callTimeout(props), TypeError, PROPS_ERROR);
      }
    );

    test("should throw a TypeError if called without props", () => {
      expectError(() => callTimeout(), TypeError, PROPS_ERROR);
    });

    test("should accept props without a prototype and read getters of a class instance", async () => {
      class Props {
        get task() {
          return () => "from a getter";
        }
        get ms() {
          return 100;
        }
      }
      const plain = trackPromise(timeout(Object.assign(Object.create(null), { task: () => "plain", ms: 100 })));
      const fromClass = trackPromise(timeout(new Props()));
      await drainMicrotasks();
      expect(plain()).toEqual({ status: "fulfilled", value: "plain" });
      expect(fromClass()).toEqual({ status: "fulfilled", value: "from a getter" });
    });
  });

  describe("task", () => {
    test.each<readonly [string, unknown]>([
      ["undefined", undefined],
      ["null", null],
      ["a number", 1],
      ["a string", "task"],
      ["an object", {}],
      ["a promise", Promise.resolve(1)],
      ["a thenable", { then() {} }],
    ])("should throw a TypeError if task is %s", (_label, task) => {
      expectError(() => callTimeout({ task, ms: 100 }), TypeError, TASK_ERROR);
    });

    test("should throw a TypeError if task is missing", () => {
      expectError(() => callTimeout({ ms: 100 }), TypeError, TASK_ERROR);
    });
  });

  describe("ms", () => {
    test.each<readonly [string, unknown]>([
      ["a numeric string", "1000"],
      ["null", null],
      ["undefined", undefined],
      ["a boolean", true],
      ["a bigint", 1000n],
    ])("should throw a TypeError if ms is %s", (_label, ms) => {
      expectError(() => callTimeout({ task: () => 1, ms }), TypeError, MS_ERROR);
    });

    test("should throw a TypeError if ms is missing", () => {
      expectError(() => callTimeout({ task: () => 1 }), TypeError, MS_ERROR);
    });

    test.each([0, -0, -1, NaN, Infinity, -Infinity, 2147483648])("should throw a RangeError if ms is %o", (ms) => {
      expectError(() => timeout({ task: () => 1, ms }), RangeError, MS_ERROR);
    });

    test.each([0.5, 1, 2147483647])("should accept ms %o", (ms) => {
      expect(() => trackPromise(timeout({ task: () => 1, ms }))).not.toThrow();
    });
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown, ErrorClass, string]>([
      ["props before the fields", Object.assign([], { task: "x" }), TypeError, PROPS_ERROR],
      ["task before ms", { task: "x", ms: 0 }, TypeError, TASK_ERROR],
      ["the type of ms before signal", { task: () => 1, ms: "x", signal: 1 }, TypeError, MS_ERROR],
      ["the range of ms before signal", { task: () => 1, ms: 0, signal: 1 }, RangeError, MS_ERROR],
    ])("should report %s", (_label, props, type, message) => {
      expectError(() => callTimeout(props), type, message);
    });

    test("should throw synchronously, without calling the task, starting a timer or adding a listener", () => {
      const signal = fakeSignal();
      const task = vi.fn();
      expectError(() => callTimeout({ task, ms: 0, signal }), RangeError, MS_ERROR);
      expect(task).not.toHaveBeenCalled();
      expect(pendingTimers()).toBe(0);
      expect(signal.added()).toBe(0);
    });
  });
});
