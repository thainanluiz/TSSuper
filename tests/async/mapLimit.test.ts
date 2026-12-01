import { describe, expect, test, vi } from "vitest";
import { type Deferred, deferred } from "../helpers/deferred";
import { expectError } from "../helpers/errors";
import { random } from "../helpers/generators";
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
  drainMicrotasks,
  expectNoUnhandledRejection,
  pendingTimers,
  trackPromise,
  useFakeTimers,
} from "../helpers/timers";
import { NOT_NUMBERS } from "../helpers/values";

// Read at each call, so a missing function fails each test, not the whole file
const mapLimit = ((...args: Parameters<typeof async.mapLimit>) => async.mapLimit(...args)) as typeof async.mapLimit;
const callMapLimit = withAnyArgs(mapLimit);

const PROPS_ERROR = "props must be an object";
const ITEMS_ERROR = "items must be an array";
const CALLBACK_ERROR = "callback must be a function";
const CONCURRENCY_ERROR = "concurrency must be a positive integer (at most 9007199254740991)";

type ErrorClass = new (message?: string) => Error;
type Call<R> = { item: unknown; index: number; signal: async.TaskSignal; work: Deferred<R> };

/**
 * A callback whose calls the test settles by hand. It counts how many calls
 * run at once and keeps the highest count.
 */
function controlled<R = string>() {
  const calls: Call<R>[] = [];
  let active = 0;
  let peak = 0;
  const callback = vi.fn((item: unknown, index: number, signal: async.TaskSignal) => {
    const work = deferred<R>();
    active++;
    peak = Math.max(peak, active);
    calls.push({ item, index, signal, work });
    return work.promise.finally(() => {
      active--;
    });
  });
  return {
    callback,
    calls,
    call: (index: number) => calls.find((call) => call.index === index) as Call<R>,
    started: () => calls.map((call) => call.index),
    active: () => active,
    peak: () => peak,
  };
}

const letters = (count: number) => Array.from({ length: count }, (_, i) => String.fromCharCode(97 + (i % 26)) + i);

describe("mapLimit", () => {
  useFakeTimers();

  describe("concurrency", () => {
    test("should start up to concurrency calls at once, synchronously, in index order", () => {
      const tasks = controlled();
      trackPromise(mapLimit({ items: letters(5), callback: tasks.callback, concurrency: 2 }));
      expect(tasks.started()).toEqual([0, 1]);
      expect(tasks.active()).toBe(2);
    });

    test("should start the next item, in index order, as soon as one finishes", async () => {
      const tasks = controlled();
      const items = letters(5);
      const state = trackPromise(mapLimit({ items, callback: tasks.callback, concurrency: 2 }));

      tasks.call(1).work.resolve("one");
      await drainMicrotasks();
      expect(tasks.started()).toEqual([0, 1, 2]);
      tasks.call(0).work.resolve("zero");
      await drainMicrotasks();
      expect(tasks.started()).toEqual([0, 1, 2, 3]);
      tasks.call(3).work.resolve("three");
      await drainMicrotasks();
      expect(tasks.started()).toEqual([0, 1, 2, 3, 4]);
      tasks.call(2).work.resolve("two");
      tasks.call(4).work.resolve("four");
      await drainMicrotasks();

      expect(state()).toEqual({ status: "fulfilled", value: ["zero", "one", "two", "three", "four"] });
      expect(tasks.peak()).toBe(2);
    });

    const orders: ReadonlyArray<readonly [string, (running: Call<string>[], step: number) => Call<string>]> = [
      ["the first one", (running) => running[0] as Call<string>],
      ["the last one", (running) => running[running.length - 1] as Call<string>],
      [
        "a seeded random one",
        (() => {
          const r = random(31);
          return (running: Call<string>[]) => running[r.int(0, running.length - 1)] as Call<string>;
        })(),
      ],
    ];
    describe.each(orders)("finishing %s each time", (_label, pick) => {
      test.each([1, 2, 3, 7, 20, 30])("should never run more than %o at once", async (concurrency) => {
        const tasks = controlled();
        const items = letters(20);
        const state = trackPromise(mapLimit({ items, callback: tasks.callback, concurrency }));
        const finished = new Set<number>();

        for (let step = 0; finished.size < items.length; step++) {
          expect(tasks.active()).toBeLessThanOrEqual(concurrency);
          // The calls start in index order: always 0, 1, 2...
          expect(tasks.started()).toEqual(Array.from({ length: tasks.calls.length }, (_, i) => i));
          const running = tasks.calls.filter((call) => !finished.has(call.index));
          const next = pick(running, step);
          finished.add(next.index);
          next.work.resolve(`done ${next.index}`);
          await drainMicrotasks();
        }

        expect(tasks.peak()).toBe(Math.min(concurrency, items.length));
        expect(state()).toEqual({ status: "fulfilled", value: items.map((_, i) => `done ${i}`) });
      });
    });

    test.each([1, 2, 7, 50])("should keep at most %o running with seeded delays on the fake clock", async (concurrency) => {
      const r = random(concurrency);
      const delays = Array.from({ length: 500 }, () => r.int(1, 50));
      let active = 0;
      let peak = 0;
      const state = trackPromise(
        mapLimit({
          items: delays,
          callback: (delay, index) =>
            new Promise<number>((resolve) => {
              active++;
              peak = Math.max(peak, active);
              setTimeout(() => {
                active--;
                resolve(index);
              }, delay);
            }),
          concurrency,
        })
      );
      await vi.runAllTimersAsync();
      expect(peak).toBe(concurrency);
      expect(state()).toEqual({ status: "fulfilled", value: delays.map((_, i) => i) });
      expect(pendingTimers()).toBe(0);
    });

    test("should start every item at once when concurrency is at least the number of items", () => {
      const tasks = controlled();
      trackPromise(mapLimit({ items: letters(4), callback: tasks.callback, concurrency: 4 }));
      expect(tasks.started()).toEqual([0, 1, 2, 3]);
      const more = controlled();
      trackPromise(mapLimit({ items: letters(4), callback: more.callback, concurrency: Number.MAX_SAFE_INTEGER }));
      expect(more.started()).toEqual([0, 1, 2, 3]);
    });

    test("should pass each item, its index and the signal", () => {
      const tasks = controlled();
      const items = [{ id: 1 }, { id: 2 }];
      trackPromise(mapLimit({ items, callback: tasks.callback, concurrency: 2 }));
      expect(tasks.calls[0]?.item).toBe(items[0]);
      expect(tasks.calls[1]?.item).toBe(items[1]);
      expect(tasks.calls.map((call) => call.index)).toEqual([0, 1]);
      expect(tasks.calls[0]?.signal).toBeInstanceOf(AbortSignal);
    });
  });

  describe("results", () => {
    test("should give the results in the order of the items, not the order they finish in", async () => {
      const tasks = controlled<number>();
      const state = trackPromise(mapLimit({ items: [10, 20, 30], callback: tasks.callback, concurrency: 3 }));
      tasks.call(2).work.resolve(3);
      tasks.call(1).work.resolve(2);
      tasks.call(0).work.resolve(1);
      await drainMicrotasks();
      expect(state()).toEqual({ status: "fulfilled", value: [1, 2, 3] });
    });

    test("should take values that are not thenables, and wait for thenables", async () => {
      const thenable = {
        then(resolve: (value: string) => void) {
          setTimeout(() => resolve("later"), 10);
        },
      } as unknown as PromiseLike<string>;
      const state = trackPromise(
        mapLimit({
          items: [0, 1, 2, 3, 4],
          callback: (item): unknown => [undefined, null, { then: 1 }, thenable, Promise.resolve("now")][item],
          concurrency: 2,
        })
      );
      await vi.runAllTimersAsync();
      const result = state();
      expect(result.status).toBe("fulfilled");
      const values = result.status === "fulfilled" ? (result.value as unknown[]) : [];
      expect(values).toEqual([undefined, null, { then: 1 }, "later", "now"]);
    });

    test("should resolve with [] for no items, without calling the callback", async () => {
      const callback = vi.fn();
      const state = trackPromise(mapLimit({ items: [], callback, concurrency: 3 }));
      await drainMicrotasks();
      expect(state()).toEqual({ status: "fulfilled", value: [] });
      expect(callback).not.toHaveBeenCalled();
    });

    test("should give a new array and leave the items alone", async () => {
      const items = Object.freeze([1, 2, 3]);
      const state = trackPromise(mapLimit({ items, callback: (item) => item * 2, concurrency: 2 }));
      await drainMicrotasks();
      const result = state();
      expect(result).toEqual({ status: "fulfilled", value: [2, 4, 6] });
      expect(result.status === "fulfilled" && result.value).not.toBe(items);
      expect(items).toEqual([1, 2, 3]);
    });

    test("should pass a hole of a sparse array as undefined", async () => {
      const seen: unknown[] = [];
      const state = trackPromise(mapLimit({ items: [1, , 3], callback: (item) => seen.push(item), concurrency: 1 }));
      await drainMicrotasks();
      expect(seen).toEqual([1, undefined, 3]);
      expect(state().status).toBe("fulfilled");
    });

    // The length is read once, at the call; each item when its call starts
    test("should keep the length it was called with, and read each item when its call starts", async () => {
      const items = [1, 2, 3];
      const tasks = controlled<number>();
      const state = trackPromise(mapLimit({ items, callback: tasks.callback, concurrency: 2 }));
      items[2] = 30;
      items.push(4);

      tasks.call(0).work.resolve(0);
      await drainMicrotasks();
      expect(tasks.started()).toEqual([0, 1, 2]);
      expect(tasks.call(2).item).toBe(30);
      // A free slot, and an item pushed after the call: it does not start
      tasks.call(1).work.resolve(1);
      await drainMicrotasks();
      expect(tasks.started()).toEqual([0, 1, 2]);
      tasks.call(2).work.resolve(2);
      await drainMicrotasks();
      expect(state()).toEqual({ status: "fulfilled", value: [0, 1, 2] });
    });

    // Each next call starts from the promise handler, a microtask later, even
    // after a callback that returns at once
    test("should start the next call a microtask later, even after a synchronous callback", async () => {
      const started: number[] = [];
      const state = trackPromise(
        mapLimit({
          items: [0, 1, 2],
          callback: (item) => {
            started.push(item);
            return item;
          },
          concurrency: 1,
        })
      );
      expect(started).toEqual([0]);
      await drainMicrotasks();
      expect(started).toEqual([0, 1, 2]);
      expect(state()).toEqual({ status: "fulfilled", value: [0, 1, 2] });
    });
  });

  // A queue this long overflows the call stack if each item starts the next
  // one recursively, which a synchronous callback would reveal
  describe("a queue of 100,000 items", () => {
    const items = Array.from({ length: 100_000 }, (_, i) => i);
    const expected = items.map((item) => item * 2);

    test.each<readonly [string, (item: number) => number | Promise<number>]>([
      ["a synchronous callback", (item) => item * 2],
      ["a callback that returns a resolved promise", (item) => Promise.resolve(item * 2)],
      ["a callback that settles on a later turn of the event loop", (item) => drainMicrotasks().then(() => item * 2)],
    ])(
      "should go through it with %s",
      async (_label, callback) => {
        const state = trackPromise(mapLimit({ items, callback, concurrency: 10 }));
        for (let turn = 0; turn < 20_000 && state().status === "pending"; turn++) await drainMicrotasks();
        expect(state()).toEqual({ status: "fulfilled", value: expected });
      },
      30_000
    );
  });

  describe("the first failure", () => {
    test("should reject at once with the first error, start no other item and abort the signal with that error first", async () => {
      const tasks = controlled();
      const error = new Error("item 1 failed");
      let abortedWhenRejected: boolean | undefined;
      const promise = mapLimit({ items: letters(6), callback: tasks.callback, concurrency: 3 });
      promise.catch(() => {
        abortedWhenRejected = tasks.calls[0]?.signal.aborted;
      });
      const state = trackPromise(promise);

      tasks.call(1).work.reject(error);
      await drainMicrotasks();
      expect(rejectionOf(state())).toBe(error);
      expect(abortedWhenRejected).toBe(true);
      expect(tasks.calls[0]?.signal.reason).toBe(error);

      // The calls already running go on, but nothing new starts, their
      // results are ignored and their rejections are handled
      await expectNoUnhandledRejection(() => {
        tasks.call(0).work.resolve("late");
        tasks.call(2).work.reject(new Error("late too"));
      });
      // Not later either, whatever timers run
      await vi.runAllTimersAsync();
      expect(tasks.started()).toEqual([0, 1, 2]);
      expect(rejectionOf(state())).toBe(error);
    });

    test("should reject when a callback that starts later throws synchronously", async () => {
      const error = new Error("thrown later");
      const callback = vi.fn((item: number, _index: number) => {
        if (item === 1) throw error;
        return item;
      });
      const state = trackPromise(mapLimit({ items: [0, 1, 2], callback, concurrency: 1 }));
      await expectNoUnhandledRejection(() => drainMicrotasks());
      expect(rejectionOf(state())).toBe(error);
      expect(callback.mock.calls.map((call) => call[1])).toEqual([0, 1]);
    });

    test("should reject with the first error when a callback throws synchronously, and start nothing after it", async () => {
      const error = new Error("thrown");
      const callback = vi.fn((item: number, _index: number) => {
        if (item === 1) throw error;
        return new Promise<number>(() => {});
      });
      let promise: Promise<unknown> | undefined;
      expect(() => {
        promise = mapLimit({ items: [0, 1, 2, 3], callback, concurrency: 3 });
      }).not.toThrow();
      const state = trackPromise(promise as Promise<unknown>);
      await drainMicrotasks();
      expect(rejectionOf(state())).toBe(error);
      expect(callback.mock.calls.map((call) => call[1])).toEqual([0, 1]);
    });

    test("should keep the error that came first when two fail together", async () => {
      const tasks = controlled();
      const first = new Error("first");
      const state = trackPromise(mapLimit({ items: letters(3), callback: tasks.callback, concurrency: 3 }));
      tasks.call(2).work.reject(first);
      tasks.call(0).work.reject(new Error("second"));
      await drainMicrotasks();
      expect(rejectionOf(state())).toBe(first);
    });

    test("should count reading a then that throws as a failure", async () => {
      const error = new Error("then getter");
      const state = trackPromise(
        mapLimit({
          items: [1],
          callback: () =>
            ({
              get then(): never {
                throw error;
              },
            }) as unknown as PromiseLike<number>,
          concurrency: 1,
        })
      );
      await drainMicrotasks();
      expect(rejectionOf(state())).toBe(error);
    });
  });

  describe("the signal of the callback", () => {
    test("should be the same signal for every call, and not be aborted when all succeed", async () => {
      const tasks = controlled();
      const state = trackPromise(mapLimit({ items: letters(4), callback: tasks.callback, concurrency: 2 }));
      for (let index = 0; index < 4; index++) {
        tasks.call(index).work.resolve("ok");
        await drainMicrotasks();
      }
      expect(state().status).toBe("fulfilled");
      const signals = tasks.calls.map((call) => call.signal);
      expect(signals.every((signal) => signal === signals[0])).toBe(true);
      expect(signals[0]?.aborted).toBe(false);
    });
  });

  describe("signal", () => {
    test.each(NOT_SIGNALS)("should throw a TypeError if signal is %s", (_label, signal) => {
      expectError(() => callMapLimit({ items: [1], callback: () => 1, concurrency: 1, signal }), TypeError, SIGNAL_ERROR);
    });

    test("should behave as without a signal when signal is undefined", async () => {
      const state = trackPromise(mapLimit({ items: [1], callback: (item) => item, concurrency: 1, signal: undefined }));
      await drainMicrotasks();
      expect(state()).toEqual({ status: "fulfilled", value: [1] });
    });

    describe.each(SIGNAL_KINDS)("with %s", (_label, create) => {
      test("should return a rejected promise, without calling the callback or adding a listener, when already aborted", async () => {
        const { signal, abort, listeners } = create();
        const reason = new Error("before");
        abort(reason);
        const callback = vi.fn();
        let promise: Promise<unknown> | undefined;
        expect(() => {
          promise = mapLimit({ items: [1, 2], callback, concurrency: 1, signal });
        }).not.toThrow();
        const state = trackPromise(promise as Promise<unknown>);
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(reason);
        expect(callback).not.toHaveBeenCalled();
        expect(listeners()).toBe(0);
        expect(pendingTimers()).toBe(0);
      });

      // The aborted signal is checked before the empty items
      test("should reject, not resolve with [], when already aborted and there are no items", async () => {
        const { signal, abort } = create();
        const reason = new Error("before");
        abort(reason);
        const state = trackPromise(mapLimit({ items: [], callback: () => 1, concurrency: 1, signal }));
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(reason);
      });

      test("should reject at once with the reason, abort the callbacks' signal first and start nothing new", async () => {
        const { signal, abort, listeners } = create();
        const tasks = controlled();
        const reason = new Error("stopped");
        let abortedWhenRejected: boolean | undefined;
        const promise = mapLimit({ items: letters(5), callback: tasks.callback, concurrency: 2, signal });
        promise.catch(() => {
          abortedWhenRejected = tasks.calls[0]?.signal.aborted;
        });
        const state = trackPromise(promise);
        abort(reason);
        await drainMicrotasks();

        expect(rejectionOf(state())).toBe(reason);
        expect(abortedWhenRejected).toBe(true);
        expect(tasks.calls[0]?.signal.reason).toBe(reason);
        expect(listeners()).toBe(0);

        await expectNoUnhandledRejection(() => {
          tasks.call(0).work.resolve("late");
          tasks.call(1).work.reject(new Error("late"));
        });
        await vi.runAllTimersAsync();
        expect(tasks.started()).toEqual([0, 1]);
        expect(rejectionOf(state())).toBe(reason);
      });

      test("should reject with the reason when a callback aborts the signal synchronously", async () => {
        const { signal, abort, listeners } = create();
        const reason = new Error("aborted by a callback");
        const callback = vi.fn((item: number) => {
          if (item === 0) abort(reason);
          return new Promise<number>(() => {});
        });
        const state = trackPromise(mapLimit({ items: [0, 1, 2], callback, concurrency: 3, signal }));
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(reason);
        expect(callback).toHaveBeenCalledTimes(1);
        expect(listeners()).toBe(0);
      });

      test("should remove its listener when every item is done, and ignore a later abort", async () => {
        const { signal, abort, listeners } = create();
        const tasks = controlled();
        const state = trackPromise(mapLimit({ items: letters(2), callback: tasks.callback, concurrency: 2, signal }));
        tasks.call(0).work.resolve("a");
        tasks.call(1).work.resolve("b");
        await drainMicrotasks();
        expect(listeners()).toBe(0);
        abort(new Error("too late"));
        await drainMicrotasks();
        expect(state()).toEqual({ status: "fulfilled", value: ["a", "b"] });
        expect(tasks.calls[0]?.signal.aborted).toBe(false);
      });

      test("should remove its listener after the first failure, and keep that error after a later abort", async () => {
        const { signal, abort, listeners } = create();
        const tasks = controlled();
        const error = new Error("failed");
        const state = trackPromise(mapLimit({ items: letters(3), callback: tasks.callback, concurrency: 2, signal }));
        tasks.call(0).work.reject(error);
        await drainMicrotasks();
        expect(listeners()).toBe(0);
        abort(new Error("too late"));
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(error);
        expect(tasks.calls[0]?.signal.reason).toBe(error);
      });

      test("should leave no listener after many calls on one signal, however they end", async () => {
        const { signal, abort, listeners } = create();
        for (let i = 0; i < 10; i++) {
          trackPromise(mapLimit({ items: [i], callback: (item) => item, concurrency: 1, signal }));
          trackPromise(mapLimit({ items: [i], callback: () => Promise.reject(new Error("no")), concurrency: 1, signal }));
          trackPromise(mapLimit({ items: [], callback: () => 1, concurrency: 1, signal }));
        }
        const pending = trackPromise(mapLimit({ items: [1], callback: () => new Promise(() => {}), concurrency: 1, signal }));
        await drainMicrotasks();
        expect(listeners()).toBe(1);
        abort(new Error("end"));
        await drainMicrotasks();
        expect(pending().status).toBe("rejected");
        expect(listeners()).toBe(0);
      });
    });

    describe("abort reason", () => {
      test.each(REASONS)("should reject with the reason as it is when it is %s, and give it to the callbacks' signal", async (_label, reason) => {
        const controller = new AbortController();
        const tasks = controlled();
        const state = trackPromise(mapLimit({ items: [1], callback: tasks.callback, concurrency: 1, signal: controller.signal }));
        controller.abort(reason);
        await drainMicrotasks();
        expect(rejectionOf(state())).toBe(reason);
        expect(tasks.calls[0]?.signal.reason).toBe(reason);
      });

      test("should reject with an AbortError, the same one the callbacks' signal gets, when the signal has no reason", async () => {
        const signal = fakeSignal();
        const tasks = controlled();
        const state = trackPromise(mapLimit({ items: [1], callback: tasks.callback, concurrency: 1, signal }));
        signal.abort();
        await drainMicrotasks();
        const reason = rejectionOf(state());
        expectAbortError(reason);
        expect(tasks.calls[0]?.signal.reason).toBe(reason);
      });
    });
  });

  describe("props", () => {
    test.each<readonly [string, unknown]>([["undefined", undefined], ...NOT_PROPS])(
      "should throw a TypeError if props is %s",
      (_label, props) => {
        expectError(() => callMapLimit(props), TypeError, PROPS_ERROR);
      }
    );

    test("should throw a TypeError if called without props", () => {
      expectError(() => callMapLimit(), TypeError, PROPS_ERROR);
    });

    test("should accept props without a prototype and read getters of a class instance", async () => {
      class Props {
        get items() {
          return [1, 2];
        }
        get callback() {
          return (item: number) => item * 10;
        }
        get concurrency() {
          return 1;
        }
      }
      const plain = trackPromise(
        mapLimit(Object.assign(Object.create(null), { items: [1], callback: (item: number) => item, concurrency: 1 }))
      );
      const fromClass = trackPromise(mapLimit(new Props()));
      await drainMicrotasks();
      expect(plain()).toEqual({ status: "fulfilled", value: [1] });
      expect(fromClass()).toEqual({ status: "fulfilled", value: [10, 20] });
    });
  });

  describe("items", () => {
    test.each<readonly [string, unknown]>([
      ["undefined", undefined],
      ["null", null],
      ["a number", 1],
      ["a string", "abc"],
      ["an object with a length", { length: 1, 0: "a" }],
      ["a Float64Array", new Float64Array([1, 2])],
      ["a Set", new Set([1, 2])],
    ])("should throw a TypeError if items is %s", (_label, items) => {
      expectError(() => callMapLimit({ items, callback: () => 1, concurrency: 1 }), TypeError, ITEMS_ERROR);
    });

    test("should refuse a generator without reading it", () => {
      let read = 0;
      function* values() {
        read++;
        yield 1;
      }
      expectError(() => callMapLimit({ items: values(), callback: () => 1, concurrency: 1 }), TypeError, ITEMS_ERROR);
      expect(read).toBe(0);
    });
  });

  describe("callback", () => {
    test.each<readonly [string, unknown]>([
      ["undefined", undefined],
      ["null", null],
      ["a string", "callback"],
      ["an object", {}],
      ["a promise", Promise.resolve(1)],
    ])("should throw a TypeError if callback is %s", (_label, callback) => {
      expectError(() => callMapLimit({ items: [1], callback, concurrency: 1 }), TypeError, CALLBACK_ERROR);
    });
  });

  describe("concurrency", () => {
    test.each<readonly [string, unknown]>([["undefined", undefined], ...NOT_NUMBERS])(
      "should throw a TypeError if concurrency is %s",
      (_label, concurrency) => {
        expectError(() => callMapLimit({ items: [1], callback: () => 1, concurrency }), TypeError, CONCURRENCY_ERROR);
      }
    );

    // No Infinity: a call without a limit passes items.length
    test.each([0, -0, -1, 2.5, NaN, Infinity, -Infinity, 2 ** 53])("should throw a RangeError if concurrency is %o", (concurrency) => {
      expectError(() => mapLimit({ items: [1], callback: () => 1, concurrency }), RangeError, CONCURRENCY_ERROR);
    });
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown, ErrorClass, string]>([
      ["props before the fields", Object.assign([], { items: "x" }), TypeError, PROPS_ERROR],
      ["items before callback", { items: "x", callback: 1 }, TypeError, ITEMS_ERROR],
      ["callback before concurrency", { items: [1], callback: 1, concurrency: 0 }, TypeError, CALLBACK_ERROR],
      ["concurrency before signal", { items: [1], callback: () => 1, concurrency: 0, signal: 1 }, RangeError, CONCURRENCY_ERROR],
    ])("should report %s", (_label, props, type, message) => {
      expectError(() => callMapLimit(props), type, message);
    });

    test("should throw synchronously, without calling the callback or adding a listener", () => {
      const signal = fakeSignal();
      const callback = vi.fn();
      expectError(() => callMapLimit({ items: [1], callback, concurrency: 0, signal }), RangeError, CONCURRENCY_ERROR);
      expect(callback).not.toHaveBeenCalled();
      expect(signal.added()).toBe(0);
    });
  });
});
