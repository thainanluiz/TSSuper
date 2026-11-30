import { describe, expect, test, vi } from "vitest";
import { deferred } from "../helpers/deferred";
import { expectError } from "../helpers/errors";
import { NOT_PROPS, withAnyArgs } from "../helpers/props";
import { MAX_RANDOM } from "../helpers/random";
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
  recordTimeoutDelays,
  trackPromise,
  useFakeTimers,
} from "../helpers/timers";
import { NOT_NUMBERS } from "../helpers/values";

// Read at each call, so a missing module fails each test, not the whole file
const retry = ((...args: Parameters<typeof async.retry>) => async.retry(...args)) as typeof async.retry;
const callRetry = withAnyArgs(retry);

const FN_ERROR = "fn must be a function";
const OPTIONS_ERROR = "options must be an object if defined";
const ATTEMPTS_ERROR = "attempts must be a positive integer (at most 9007199254740991)";
const DELAY_ERROR = "delay must be a number from 0 to 2147483647 or a function";
const DELAY_RESULT_ERROR = "delay must return a number from 0 to 2147483647";
const SHOULD_RETRY_ERROR = "shouldRetry must be a function if defined";

type ErrorClass = new (message?: string) => Error;

/** An async fn that rejects with `errors` in order, then resolves with `value`. */
function failing<T>(errors: readonly unknown[], value?: T) {
  return vi.fn(async (attempt: number, _signal: async.TaskSignal) => {
    if (attempt <= errors.length) throw errors[attempt - 1];
    return value as T;
  });
}

/** Errors with distinct messages, compared by identity. */
const errors = (count: number) => Array.from({ length: count }, (_, i) => new Error(`attempt ${i + 1}`));

/** Let the retry handle what is queued, then move the clock by `ms`. */
async function wait(ms: number): Promise<void> {
  await drainMicrotasks();
  await advanceTimeAsync(ms);
  await drainMicrotasks();
}

describe("retry", () => {
  useFakeTimers();

  describe("attempts", () => {
    test("should call fn once, synchronously, with attempt 1, and resolve with its value", async () => {
      const fn = vi.fn((_attempt: number, _signal: async.TaskSignal) => 42);
      const state = trackPromise(retry(fn));
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn.mock.calls[0]?.[0]).toBe(1);
      await drainMicrotasks();
      expect(state()).toEqual({ status: "fulfilled", value: 42 });
      expect(pendingTimers()).toBe(0);
    });

    test("should resolve with the value of an async fn", async () => {
      const state = trackPromise(retry(async () => "done"));
      await drainMicrotasks();
      expect(state()).toEqual({ status: "fulfilled", value: "done" });
    });

    test("should try again after each failure and resolve with the first success", async () => {
      const [first, second] = errors(2);
      const fn = failing([first, second], "ok");
      const state = trackPromise(retry(fn, { delay: 100 }));

      await wait(99);
      expect(fn).toHaveBeenCalledTimes(1);
      await wait(1);
      expect(fn).toHaveBeenCalledTimes(2);
      await wait(100);
      expect(fn.mock.calls.map((call) => call[0])).toEqual([1, 2, 3]);
      expect(state()).toEqual({ status: "fulfilled", value: "ok" });
      expect(pendingTimers()).toBe(0);
    });

    test("should reject with the last error, as it came, after all attempts, without a last wait", async () => {
      const all = errors(3);
      const fn = failing(all);
      const delays = recordTimeoutDelays();
      const state = trackPromise(retry(fn, { delay: 100 }));

      await wait(100);
      await wait(100);
      expect(fn).toHaveBeenCalledTimes(3);
      expect(rejectionOf(state())).toBe(all[2]);
      expect(delays()).toEqual([100, 100]);
      expect(pendingTimers()).toBe(0);
    });

    test.each([1, 2, 5])("should call fn exactly %o times when every attempt fails", async (attempts) => {
      const all = errors(attempts);
      const fn = failing(all);
      const state = trackPromise(retry(fn, { attempts }));
      await vi.runAllTimersAsync();
      expect(fn).toHaveBeenCalledTimes(attempts);
      expect(rejectionOf(state())).toBe(all[attempts - 1]);
      expect(pendingTimers()).toBe(0);
    });

    test("should make 3 attempts by default", async () => {
      const fn = failing(errors(5));
      const state = trackPromise(retry(fn));
      await vi.runAllTimersAsync();
      expect(fn).toHaveBeenCalledTimes(3);
      expect(state().status).toBe("rejected");
    });

    test("should count a synchronous throw as a failed attempt, and never throw itself", async () => {
      const all = errors(2);
      const fn = vi.fn((attempt: number) => {
        throw all[attempt - 1];
      });
      let promise: Promise<unknown> | undefined;
      expect(() => {
        promise = retry(fn, { attempts: 2 });
      }).not.toThrow();
      const state = trackPromise(promise as Promise<unknown>);
      await vi.runAllTimersAsync();
      expect(fn).toHaveBeenCalledTimes(2);
      expect(rejectionOf(state())).toBe(all[1]);
    });

    test("should not call fn again after a success", async () => {
      const fn = vi.fn(() => "once");
      const state = trackPromise(retry(fn, { attempts: 5 }));
      await vi.runAllTimersAsync();
      expect(fn).toHaveBeenCalledTimes(1);
      expect(state()).toEqual({ status: "fulfilled", value: "once" });
    });

    const notThenables: ReadonlyArray<readonly [string, unknown]> = [
      ["undefined", undefined],
      ["null", null],
      ["0", 0],
      ["an empty string", ""],
      ["false", false],
      ["an object whose then is not a function", { then: 1 }],
      ["a function", () => {}],
    ];
    test.each(notThenables)("should take %s, not a thenable, as a success", async (_label, value) => {
      const fn = vi.fn(() => value);
      const state = trackPromise(retry(fn));
      await drainMicrotasks();
      expect(fn).toHaveBeenCalledTimes(1);
      const result = state();
      expect(result.status).toBe("fulfilled");
      expect(result.status === "fulfilled" && result.value).toBe(value);
    });
  });

  describe("with a custom thenable", () => {
    test("should wait for a thenable that settles later", async () => {
      // A bare thenable, not a full PromiseLike, as some libraries return
      const fn = vi.fn(
        () =>
          ({
            then(resolve: (value: number) => void) {
              setTimeout(() => resolve(7), 50);
            },
          }) as unknown as PromiseLike<number>
      );
      const state = trackPromise(retry(fn));
      await wait(49);
      expect(state().status).toBe("pending");
      await wait(1);
      expect(state()).toEqual({ status: "fulfilled", value: 7 });
      expect(fn).toHaveBeenCalledTimes(1);
    });

    test("should count a thenable that rejects as a failed attempt", async () => {
      const [first] = errors(1);
      const fn = vi.fn((attempt: number) =>
        attempt === 1
          ? ({ then: (_resolve: unknown, reject: (reason: unknown) => void) => reject(first) } as unknown as PromiseLike<string>)
          : "second"
      );
      const state = trackPromise(retry(fn));
      await vi.runAllTimersAsync();
      expect(fn).toHaveBeenCalledTimes(2);
      expect(state()).toEqual({ status: "fulfilled", value: "second" });
    });

    test("should follow a thenable only once even if it calls back twice", async () => {
      const fn = vi.fn(
        () =>
          ({
            then(resolve: (value: string) => void, reject: (reason: unknown) => void) {
              resolve("first");
              reject(new Error("too late"));
              resolve("again");
            },
          }) as unknown as PromiseLike<string>
      );
      const state = trackPromise(retry(fn));
      await vi.runAllTimersAsync();
      expect(state()).toEqual({ status: "fulfilled", value: "first" });
      expect(fn).toHaveBeenCalledTimes(1);
    });

    test("should count reading a then that throws as a failed attempt", async () => {
      const error = new Error("then getter");
      const fn = vi.fn(() => ({
        get then(): never {
          throw error;
        },
      }));
      const state = trackPromise(retry(fn, { attempts: 2 }));
      await vi.runAllTimersAsync();
      expect(fn).toHaveBeenCalledTimes(2);
      expect(rejectionOf(state())).toBe(error);
    });
  });

  describe("delay", () => {
    test("should wait the given number of ms between attempts", async () => {
      const fn = failing(errors(4));
      const delays = recordTimeoutDelays();
      const state = trackPromise(retry(fn, { attempts: 4, delay: 250 }));

      await wait(249);
      expect(fn).toHaveBeenCalledTimes(1);
      await wait(1);
      expect(fn).toHaveBeenCalledTimes(2);
      await wait(250);
      await wait(250);
      expect(fn).toHaveBeenCalledTimes(4);
      expect(delays()).toEqual([250, 250, 250]);
      expect(state().status).toBe("rejected");
    });

    test("should try again on a later turn with delay 0, the default", async () => {
      const fn = failing(errors(1), "ok");
      const delays = recordTimeoutDelays();
      const state = trackPromise(retry(fn));
      await drainMicrotasks();
      // Not on the same turn: the next attempt waits for a 0 ms timer
      expect(fn).toHaveBeenCalledTimes(1);
      await wait(0);
      expect(fn).toHaveBeenCalledTimes(2);
      expect(delays()).toEqual([0]);
      expect(state()).toEqual({ status: "fulfilled", value: "ok" });
    });

    test.each([0, 0.5, 2147483647])("should accept a delay of %o", async (delay) => {
      const fn = failing(errors(1), "ok");
      const delays = recordTimeoutDelays();
      const state = trackPromise(retry(fn, { delay }));
      await vi.runAllTimersAsync();
      expect(delays()).toEqual([delay]);
      expect(state()).toEqual({ status: "fulfilled", value: "ok" });
    });

    test("should call a delay function with the attempt that failed and its error, and wait what it returns", async () => {
      const all = errors(3);
      const fn = failing(all, "ok");
      const contexts: Array<{ attempt: number; error: unknown }> = [];
      const delay = vi.fn((context: async.RetryContext) => {
        contexts.push(context);
        return context.attempt * 100;
      });
      const delays = recordTimeoutDelays();
      const state = trackPromise(retry(fn, { attempts: 4, delay }));
      await vi.runAllTimersAsync();

      expect(contexts.map((context) => context.attempt)).toEqual([1, 2, 3]);
      contexts.forEach((context, i) => expect(context.error).toBe(all[i]));
      expect(delays()).toEqual([100, 200, 300]);
      expect(state()).toEqual({ status: "fulfilled", value: "ok" });
    });

    test.each([0, 0.5, 2147483647])("should accept %o returned by the delay function", async (value) => {
      const delays = recordTimeoutDelays();
      const state = trackPromise(retry(failing(errors(1), "ok"), { delay: () => value }));
      await vi.runAllTimersAsync();
      expect(delays()).toEqual([value]);
      expect(state()).toEqual({ status: "fulfilled", value: "ok" });
    });

    test("should not call the delay function after the last attempt or after a success", async () => {
      const exhausted = vi.fn(() => 10);
      trackPromise(retry(failing(errors(3)), { delay: exhausted }));
      await vi.runAllTimersAsync();
      expect(exhausted).toHaveBeenCalledTimes(2);

      const succeeded = vi.fn(() => 10);
      trackPromise(retry(() => "ok", { delay: succeeded }));
      await vi.runAllTimersAsync();
      expect(succeeded).not.toHaveBeenCalled();
    });

    // The exponential backoff with full jitter of the documentation
    test("should take the backoff with jitter of a delay function that uses Math.random", async () => {
      vi.spyOn(Math, "random").mockReturnValueOnce(0.5).mockReturnValueOnce(0).mockReturnValueOnce(MAX_RANDOM);
      const delays = recordTimeoutDelays();
      const state = trackPromise(
        retry(failing(errors(3), "ok"), {
          attempts: 4,
          delay: ({ attempt }) => Math.random() * Math.min(100 * 2 ** attempt, 5000),
        })
      );
      await vi.runAllTimersAsync();
      expect(delays()).toEqual([100, 0, MAX_RANDOM * 800]);
      expect(state()).toEqual({ status: "fulfilled", value: "ok" });
    });

    test("should never call Math.random itself", async () => {
      const random = vi.spyOn(Math, "random");
      trackPromise(retry(failing(errors(3)), { delay: 10 }));
      await vi.runAllTimersAsync();
      expect(random).not.toHaveBeenCalled();
    });

    test.each<readonly [string, unknown, ErrorClass]>([
      ["-1", -1, RangeError],
      ["NaN", NaN, RangeError],
      ["Infinity", Infinity, RangeError],
      ["2147483648", 2147483648, RangeError],
      ["a numeric string", "5", TypeError],
      ["null", null, TypeError],
      ["undefined", undefined, TypeError],
      ["a bigint", 5n, TypeError],
    ])(
      "should reject, without another attempt or a timer, if the delay function returns %s",
      async (_label, value, type) => {
        const fn = failing(errors(3));
        const state = trackPromise(retry(fn, { delay: () => value as number }));
        await drainMicrotasks();
        expectError(() => {
          throw rejectionOf(state());
        }, type, DELAY_RESULT_ERROR);
        expect(fn).toHaveBeenCalledTimes(1);
        expect(pendingTimers()).toBe(0);
      }
    );

    test("should reject with the error of a delay function that throws", async () => {
      const error = new Error("delay failed");
      const fn = failing(errors(3));
      const state = trackPromise(
        retry(fn, {
          delay: () => {
            throw error;
          },
        })
      );
      await drainMicrotasks();
      expect(rejectionOf(state())).toBe(error);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(pendingTimers()).toBe(0);
    });
  });

  describe("shouldRetry", () => {
    test("should be called with the error and the attempt while attempts remain", async () => {
      const all = errors(3);
      const shouldRetry = vi.fn((_error: unknown, _attempt: number) => true);
      const state = trackPromise(retry(failing(all), { shouldRetry }));
      await vi.runAllTimersAsync();
      expect(shouldRetry.mock.calls.map((call) => call[1])).toEqual([1, 2]);
      expect(shouldRetry.mock.calls[0]?.[0]).toBe(all[0]);
      expect(shouldRetry.mock.calls[1]?.[0]).toBe(all[1]);
      expect(rejectionOf(state())).toBe(all[2]);
    });

    test("should reject at once with that error when it returns false", async () => {
      const all = errors(3);
      const fn = failing(all);
      const delay = vi.fn(() => 100);
      const state = trackPromise(retry(fn, { delay, shouldRetry: () => false }));
      await drainMicrotasks();
      expect(rejectionOf(state())).toBe(all[0]);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(delay).not.toHaveBeenCalled();
      expect(pendingTimers()).toBe(0);
    });

    test("should stop when it returns false for a later attempt", async () => {
      const all = errors(5);
      const fn = failing(all);
      const state = trackPromise(retry(fn, { attempts: 5, shouldRetry: (_error, attempt) => attempt < 2 }));
      await vi.runAllTimersAsync();
      expect(fn).toHaveBeenCalledTimes(2);
      expect(rejectionOf(state())).toBe(all[1]);
    });

    test("should reject with its own error when it throws", async () => {
      const error = new Error("shouldRetry failed");
      const fn = failing(errors(3));
      const state = trackPromise(
        retry(fn, {
          shouldRetry: () => {
            throw error;
          },
        })
      );
      await drainMicrotasks();
      expect(rejectionOf(state())).toBe(error);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(pendingTimers()).toBe(0);
    });

    test("should not be called after a success, nor with a single attempt", async () => {
      const afterSuccess = vi.fn(() => true);
      trackPromise(retry(() => "ok", { shouldRetry: afterSuccess }));
      const single = vi.fn(() => true);
      trackPromise(retry(failing(errors(1)), { attempts: 1, shouldRetry: single }));
      await vi.runAllTimersAsync();
      expect(afterSuccess).not.toHaveBeenCalled();
      expect(single).not.toHaveBeenCalled();
    });

    // Only false stops: "return false to stop" works even when the function
    // returns nothing in the other cases
    test.each<readonly [string, unknown]>([
      ["undefined", undefined],
      ["0", 0],
      ["an empty string", ""],
      ["null", null],
      ["true", true],
    ])("should try again when it returns %s", async (_label, answer) => {
      const fn = failing(errors(1), "ok");
      const state = trackPromise(retry(fn, { shouldRetry: () => answer as boolean }));
      await vi.runAllTimersAsync();
      expect(fn).toHaveBeenCalledTimes(2);
      expect(state()).toEqual({ status: "fulfilled", value: "ok" });
    });
  });

  describe("the signal of fn", () => {
    test("should be the same signal in every attempt, even without options.signal", async () => {
      const fn = failing(errors(2), "ok");
      trackPromise(retry(fn));
      await vi.runAllTimersAsync();
      const signals = fn.mock.calls.map((call) => call[1]);
      expect(signals).toHaveLength(3);
      expect(signals[0]).toBeInstanceOf(AbortSignal);
      expect(signals[1]).toBe(signals[0]);
      expect(signals[2]).toBe(signals[0]);
    });

    test.each<readonly [string, () => Promise<unknown>]>([
      ["a success", async () => "ok"],
      ["the last failure", async () => Promise.reject(new Error("no"))],
    ])("should not be aborted after %s", async (_label, outcome) => {
      const fn = vi.fn((_attempt: number, _signal: async.TaskSignal) => outcome());
      trackPromise(retry(fn, { attempts: 2 }));
      await vi.runAllTimersAsync();
      expect(fn.mock.calls[0]?.[1].aborted).toBe(false);
    });

    test("should not be aborted when shouldRetry returns false", async () => {
      const fn = failing(errors(3));
      trackPromise(retry(fn, { shouldRetry: () => false }));
      await vi.runAllTimersAsync();
      expect(fn.mock.calls[0]?.[1].aborted).toBe(false);
    });
  });

  describe("signal", () => {
    test.each(NOT_SIGNALS)("should throw a TypeError if signal is %s", (_label, signal) => {
      expectError(() => callRetry(() => 1, { signal }), TypeError, SIGNAL_ERROR);
    });

    test("should behave as without a signal when signal is undefined", async () => {
      const state = trackPromise(retry(() => 1, { signal: undefined }));
      await drainMicrotasks();
      expect(state()).toEqual({ status: "fulfilled", value: 1 });
    });

    describe.each(SIGNAL_KINDS)("with %s", (_label, create) => {
      test("should return a rejected promise, without calling fn, starting a timer or adding a listener, when already aborted", async () => {
        const { signal, abort, listeners } = create();
        const reason = new Error("before");
        abort(reason);
        const fn = vi.fn();
        let promise: Promise<unknown> | undefined;
        expect(() => {
          promise = retry(fn, { signal });
        }).not.toThrow();
        const state = trackPromise(promise as Promise<unknown>);
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(reason);
        expect(fn).not.toHaveBeenCalled();
        expect(pendingTimers()).toBe(0);
        expect(listeners()).toBe(0);
      });

      test("should reject at once with the reason when aborted during a wait, clear the timer and abort the signal of fn", async () => {
        const { signal, abort, listeners } = create();
        const reason = new Error("during the wait");
        const fn = failing(errors(3));
        const state = trackPromise(retry(fn, { delay: 1000, signal }));
        await wait(500);
        abort(reason);
        await drainMicrotasks();

        expect(rejectionOf(state())).toBe(reason);
        expect(fn).toHaveBeenCalledTimes(1);
        expect(pendingTimers()).toBe(0);
        expect(listeners()).toBe(0);
        const fnSignal = fn.mock.calls[0]?.[1];
        expect(fnSignal?.aborted).toBe(true);
        expect(fnSignal?.reason).toBe(reason);

        await wait(1000);
        expect(fn).toHaveBeenCalledTimes(1);
      });

      test("should reject at once with the reason when aborted during an attempt, with the signal of fn aborted first", async () => {
        const { signal, abort, listeners } = create();
        const reason = new Error("during the attempt");
        const attempt = deferred<string>();
        let fnSignal: async.TaskSignal | undefined;
        const fn = vi.fn((_attempt: number, received: async.TaskSignal) => {
          fnSignal = received;
          return attempt.promise;
        });
        let abortedWhenRejected: boolean | undefined;
        const promise = retry(fn, { signal });
        promise.catch(() => {
          abortedWhenRejected = fnSignal?.aborted;
        });
        const state = trackPromise(promise);

        abort(reason);
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(reason);
        expect(abortedWhenRejected).toBe(true);
        expect(fnSignal?.reason).toBe(reason);
        expect(listeners()).toBe(0);
        expect(pendingTimers()).toBe(0);

        // The attempt settles later: it is ignored, and its rejection is handled
        await expectNoUnhandledRejection(() => attempt.reject(new Error("late")));
        expect(rejectionOf(state())).toBe(reason);
        expect(fn).toHaveBeenCalledTimes(1);
      });

      test("should ignore an attempt that resolves after the abort", async () => {
        const { signal, abort } = create();
        const attempt = deferred<string>();
        const state = trackPromise(retry(() => attempt.promise, { signal }));
        const reason = new Error("stop");
        abort(reason);
        attempt.resolve("late");
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(reason);
      });

      // The abort comes while retry is deciding about the next attempt: no wait
      // may start after it, or its timer would keep the process alive
      test.each<readonly [string, (abortNow: () => void) => async.RetryOptions]>([
        [
          "shouldRetry",
          (abortNow) => ({
            delay: 1000,
            shouldRetry: () => {
              abortNow();
              return true;
            },
          }),
        ],
        [
          "the delay function",
          (abortNow) => ({
            delay: () => {
              abortNow();
              return 1000;
            },
          }),
        ],
      ])("should reject with the reason, and start no wait, when %s aborts the signal", async (_label, optionsFor) => {
        const { signal, abort, listeners } = create();
        const reason = new Error("aborted meanwhile");
        const fn = failing(errors(3));
        const state = trackPromise(retry(fn, { ...optionsFor(() => abort(reason)), signal }));
        await drainMicrotasks();

        expect(rejectionOf(state())).toBe(reason);
        expect(fn).toHaveBeenCalledTimes(1);
        expect(pendingTimers()).toBe(0);
        expect(listeners()).toBe(0);
        const fnSignal = fn.mock.calls[0]?.[1];
        expect(fnSignal?.aborted).toBe(true);
        expect(fnSignal?.reason).toBe(reason);
      });

      test("should reject with the reason, not the error, when fn aborts and then throws", async () => {
        const { signal, abort } = create();
        const reason = new Error("aborted by fn");
        const state = trackPromise(
          retry(
            () => {
              abort(reason);
              throw new Error("thrown after the abort");
            },
            { signal }
          )
        );
        await vi.runAllTimersAsync();
        expect(rejectionOf(state())).toBe(reason);
      });

      test.each<readonly [string, () => Promise<unknown>, string]>([
        ["a success", async () => "ok", "fulfilled"],
        ["the last failure", async () => Promise.reject(new Error("no")), "rejected"],
      ])("should remove its listener after %s and stay settled after a later abort", async (_label, outcome, status) => {
        const { signal, abort, listeners } = create();
        const fn = vi.fn((_attempt: number, _received: async.TaskSignal) => outcome());
        const state = trackPromise(retry(fn, { attempts: 2, signal }));
        await vi.runAllTimersAsync();
        expect(state().status).toBe(status);
        expect(listeners()).toBe(0);

        abort(new Error("too late"));
        await drainMicrotasks();
        expect(state().status).toBe(status);
        expect(fn.mock.calls[0]?.[1].aborted).toBe(false);
      });

      test("should leave no listener after many retries on one signal, however they end", async () => {
        const { signal, abort, listeners } = create();
        for (let i = 0; i < 10; i++) {
          trackPromise(retry(() => i, { signal }));
          trackPromise(retry(failing(errors(3)), { signal }));
          trackPromise(retry(failing(errors(3)), { signal, shouldRetry: () => false }));
        }
        const pending = trackPromise(retry(() => new Promise(() => {}), { signal }));
        await vi.runAllTimersAsync();
        expect(listeners()).toBe(1);
        abort(new Error("end"));
        await drainMicrotasks();
        expect(pending().status).toBe("rejected");
        expect(listeners()).toBe(0);
      });
    });

    describe("abort reason", () => {
      test.each(REASONS)("should reject with the reason as it is when it is %s, and give it to fn's signal", async (_label, reason) => {
        const controller = new AbortController();
        const fn = vi.fn((_attempt: number, _signal: async.TaskSignal) => new Promise(() => {}));
        const state = trackPromise(retry(fn, { signal: controller.signal }));
        controller.abort(reason);
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(reason);
        expect(fn.mock.calls[0]?.[1].reason).toBe(reason);
      });

      test("should reject with an AbortError, the same one fn's signal gets, when the signal has no reason", async () => {
        const signal = fakeSignal();
        const fn = vi.fn((_attempt: number, _signal: async.TaskSignal) => new Promise(() => {}));
        const state = trackPromise(retry(fn, { signal }));
        signal.abort();
        await drainMicrotasks();
        const reason = rejectionOf(state());
        expectAbortError(reason);
        expect(fn.mock.calls[0]?.[1].reason).toBe(reason);
      });
    });
  });

  describe("fn", () => {
    test.each<readonly [string, unknown]>([
      ["undefined", undefined],
      ["null", null],
      ["a number", 1],
      ["a string", "fn"],
      ["an object", {}],
      ["a promise", Promise.resolve(1)],
      ["a thenable", { then() {} }],
    ])("should throw a TypeError if fn is %s", (_label, fn) => {
      expectError(() => callRetry(fn), TypeError, FN_ERROR);
    });

    test("should throw a TypeError if called without arguments", () => {
      expectError(() => callRetry(), TypeError, FN_ERROR);
    });
  });

  describe("options", () => {
    test.each(NOT_PROPS)("should throw a TypeError if options is %s", (_label, options) => {
      expectError(() => callRetry(() => 1, options), TypeError, OPTIONS_ERROR);
    });

    test("should accept undefined, an empty object, an object without a prototype and getters", async () => {
      class Options {
        get attempts() {
          return 2;
        }
      }
      const fn = failing(errors(5));
      const results = [
        trackPromise(retry(() => 1, undefined)),
        trackPromise(retry(() => 2, {})),
        trackPromise(retry(() => 3, Object.assign(Object.create(null), { attempts: 2 }))),
        trackPromise(retry(fn, new Options())),
      ];
      await vi.runAllTimersAsync();
      expect(results.map((state) => state().status)).toEqual(["fulfilled", "fulfilled", "fulfilled", "rejected"]);
      expect(fn).toHaveBeenCalledTimes(2);
    });
  });

  describe("attempts", () => {
    test.each(NOT_NUMBERS)("should throw a TypeError if attempts is %s", (_label, attempts) => {
      expectError(() => callRetry(() => 1, { attempts }), TypeError, ATTEMPTS_ERROR);
    });

    test.each([0, -1, 2.5, NaN, Infinity, -Infinity, 2 ** 53])(
      "should throw a RangeError if attempts is %o",
      (attempts) => {
        expectError(() => retry(() => 1, { attempts }), RangeError, ATTEMPTS_ERROR);
      }
    );

    test.each([1, Number.MAX_SAFE_INTEGER])("should accept attempts %o", async (attempts) => {
      const state = trackPromise(retry(() => "ok", { attempts }));
      await drainMicrotasks();
      expect(state()).toEqual({ status: "fulfilled", value: "ok" });
    });
  });

  describe("delay option", () => {
    test.each(NOT_NUMBERS)("should throw a TypeError if delay is %s", (_label, delay) => {
      expectError(() => callRetry(() => 1, { delay }), TypeError, DELAY_ERROR);
    });

    test.each([-1, -0.5, -Infinity, Infinity, NaN, 2147483648])(
      "should throw a RangeError if delay is %o",
      (delay) => {
        expectError(() => retry(() => 1, { delay }), RangeError, DELAY_ERROR);
      }
    );
  });

  describe("shouldRetry option", () => {
    test.each<readonly [string, unknown]>([
      ["null", null],
      ["a boolean", false],
      ["a string", "yes"],
      ["a number", 1],
      ["an object", {}],
    ])("should throw a TypeError if shouldRetry is %s", (_label, shouldRetry) => {
      expectError(() => callRetry(() => 1, { shouldRetry }), TypeError, SHOULD_RETRY_ERROR);
    });
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown, unknown, ErrorClass, string]>([
      ["fn before options", "x", null, TypeError, FN_ERROR],
      ["options before the fields", () => 1, Object.assign([], { attempts: "x" }), TypeError, OPTIONS_ERROR],
      ["attempts before delay", () => 1, { attempts: 0, delay: "x" }, RangeError, ATTEMPTS_ERROR],
      ["the type of attempts before delay", () => 1, { attempts: "3", delay: -1 }, TypeError, ATTEMPTS_ERROR],
      ["delay before shouldRetry", () => 1, { delay: -1, shouldRetry: 1 }, RangeError, DELAY_ERROR],
      ["shouldRetry before signal", () => 1, { shouldRetry: 1, signal: 1 }, TypeError, SHOULD_RETRY_ERROR],
    ])("should report %s", (_label, fn, options, type, message) => {
      expectError(() => callRetry(fn, options), type, message);
    });

    test("should throw synchronously, without calling fn, starting a timer or adding a listener", () => {
      const signal = fakeSignal();
      const fn = vi.fn();
      expectError(() => callRetry(fn, { attempts: 0, signal }), RangeError, ATTEMPTS_ERROR);
      expect(fn).not.toHaveBeenCalled();
      expect(pendingTimers()).toBe(0);
      expect(signal.added()).toBe(0);
    });
  });
});
