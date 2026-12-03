import { describe, expect, test, vi } from "vitest";
import { differences, runSchedule, schedules, type Limited } from "../helpers/limitFuzz";
import { debounceModel, type DebounceConfig } from "../helpers/limitModels";
import {
  describeLimitErrors,
  describeLimitSignal,
  describeLimitValidation,
  every,
  playSchedule,
  type LimitSubject,
  type Step,
} from "../helpers/limitSuite";
import { withAnyArgs } from "../helpers/props";
import { async } from "../helpers/subject";
import {
  advanceTime,
  busyLoop,
  pendingTimers,
  recordTimeoutDelays,
  shiftClock,
  useFakeTimers,
} from "../helpers/timers";

// Read at each call, so a missing function fails each test, not the whole file
const debounce = ((...args: Parameters<typeof async.debounce>) => async.debounce(...args)) as typeof async.debounce;
const create = withAnyArgs(debounce) as (...args: unknown[]) => Limited;
const subject: LimitSubject = { name: "debounce", create };

type Row = readonly [label: string, props: Record<string, unknown>, steps: readonly Step[], runs: Array<[number, unknown]>];

/** Each row: what happens with ms 100, as [time of the run, time of the call] */
function expectRuns(props: Record<string, unknown>, steps: readonly Step[], expected: Array<[number, unknown]>): void {
  const { runs, mostTimers } = playSchedule(create, props, steps);
  expect(runs).toEqual(expected);
  expect(mostTimers).toBeLessThanOrEqual(1);
  expect(pendingTimers()).toBe(0);
}

describe("debounce", () => {
  useFakeTimers();

  describe("trailing, the default", () => {
    test.each<Row>([
      ["a burst runs once, ms after its last call, with that call's argument", {}, [0, 50, 90], [[190, 90]]],
      ["a single call runs ms later", {}, [0], [[100, 0]]],
      ["calls ms apart or more are separate bursts", {}, [0, 100, 250], [[100, 0], [200, 100], [350, 250]]],
    ])("%s", (_label, props, steps, expected) => {
      expectRuns(props, steps, expected);
    });

    test("should not run before ms has passed since the last call", () => {
      const callback = vi.fn();
      const search = debounce({ callback, ms: 100 });
      search();
      advanceTime(99);
      search();
      advanceTime(99);
      expect(callback).not.toHaveBeenCalled();
      advanceTime(1);
      expect(callback).toHaveBeenCalledTimes(1);
    });

    test("should run with the this and every argument of the last call", () => {
      const callback = vi.fn();
      const search = create({ callback, ms: 100 });
      const first = { name: "first" };
      const last = { name: "last" };
      search.call(first, "a", 1);
      search.call(last, "ab", 2, undefined);
      advanceTime(100);
      expect(callback.mock.calls).toEqual([["ab", 2, undefined]]);
      expect(callback.mock.contexts[0]).toBe(last);
    });
  });

  describe("leading", () => {
    test.each<Row>([
      [
        "leading only: the first call of a burst runs at once, the others are dropped",
        { leading: true, trailing: false },
        [0, 50, 120, 230],
        [
          [0, 0],
          [230, 230],
        ],
      ],
      ["leading and trailing: a single call runs once, in the call", { leading: true }, [0], [[0, 0]]],
      [
        "leading and trailing: a burst runs at its start and ms after its end",
        { leading: true },
        [0, 50, 90],
        [
          [0, 0],
          [190, 90],
        ],
      ],
      // As in lodash: the call that comes when the wait ends starts a new
      // burst, so it runs right after the trailing run
      [
        "leading and trailing: a call at the end of a wait runs right after the trailing run",
        { leading: true },
        [0, 50, 150, 160],
        [
          [0, 0],
          [150, 50],
          [150, 150],
          [260, 160],
        ],
      ],
    ])("%s", (_label, props, steps, expected) => {
      expectRuns(props, steps, expected);
    });

    test("should run the leading call inside the call, synchronously", () => {
      const callback = vi.fn();
      create({ callback, ms: 100, leading: true })("now");
      expect(callback.mock.calls).toEqual([["now"]]);
    });
  });

  describe("maxWait", () => {
    test.each<Row>([
      [
        "a burst that never stops runs at least every maxWait",
        { maxWait: 250 },
        every(50, 0, 600),
        [
          [250, 200],
          [500, 450],
          [700, 600],
        ],
      ],
      [
        "with leading",
        { leading: true, maxWait: 250 },
        every(50, 0, 600),
        [
          [0, 0],
          [250, 200],
          [500, 450],
          [700, 600],
        ],
      ],
      [
        "maxWait equal to ms",
        { maxWait: 100 },
        every(50, 0, 300),
        [
          [100, 50],
          [200, 150],
          [300, 250],
          [400, 300],
        ],
      ],
      // The clean grid: lodash 4.17.21 arms the full ms here, and runs at 150
      [
        "a wait that a call opens without running ends maxWait after the last run, if that comes first",
        { maxWait: 120 },
        [0, [10, "flush"], 50],
        [
          [10, 0],
          [130, 50],
        ],
      ],
      ["undefined is no maxWait", { maxWait: undefined }, every(50, 0, 600), [[700, 600]]],
    ])("%s", (_label, props, steps, expected) => {
      expectRuns(props, steps, expected);
    });
  });

  // No timer fires while a synchronous loop runs: only Date.now() moves
  describe("in a busy loop", () => {
    function inLoop(props: Record<string, unknown>, times: readonly number[]) {
      const start = Date.now();
      const runs: Array<[number, unknown]> = [];
      const limited = create({ callback: (value: unknown) => runs.push([Date.now() - start, value]), ms: 100, ...props });
      busyLoop(times, (t) => limited(t));
      const inside = runs.length;
      advanceTime(1000);
      return { runs, inside };
    }

    test("should run nothing inside the loop without maxWait, and the last call ms after it", () => {
      const { runs, inside } = inLoop({}, every(10, 0, 600));
      expect(inside).toBe(0);
      expect(runs).toEqual([[700, 600]]);
    });

    // The call at 150 comes due while the timer of 100 is still pending.
    // Without maxWait nothing runs in it; the timer fires late, at the end of
    // the loop, finds that call 0 ms old, and waits ms more
    test.each<readonly [leading: boolean, runs: Array<[number, unknown]>]>([
      [false, [[250, 150]]],
      [
        true,
        [
          [0, 0],
          [250, 150],
        ],
      ],
    ])("should run a call that comes due before the late timer ms after it, with leading %o", (leading, expected) => {
      const { runs, inside } = inLoop({ leading }, [0, 150]);
      expect(runs).toEqual(expected);
      expect(inside).toBe(leading ? 1 : 0);
      expect(pendingTimers()).toBe(0);
    });

    test("should run inside the calls with maxWait, every maxWait, with the argument of that call", () => {
      const { runs, inside } = inLoop({ maxWait: 250 }, every(10, 0, 600));
      expect(runs).toEqual([
        [250, 250],
        [500, 500],
        [700, 600],
      ]);
      expect(inside).toBe(2);
    });
  });

  describe("cancel, flush and pending", () => {
    test("pending() should say whether a call waits: whether flush() would run the callback", () => {
      const limited = create({ callback: () => {}, ms: 100, leading: true });
      expect(limited.pending()).toBe(false);
      limited(1);
      // It ran at once: the wait goes on, but nothing waits
      expect(limited.pending()).toBe(false);
      expect(pendingTimers()).toBe(1);
      limited(2);
      expect(limited.pending()).toBe(true);
      advanceTime(100);
      expect(limited.pending()).toBe(false);
      limited(3);
      limited(4);
      expect(limited.pending()).toBe(true);
      limited.flush();
      expect(limited.pending()).toBe(false);
      limited(5);
      limited(6);
      limited.cancel();
      expect(limited.pending()).toBe(false);
    });

    test("pending() should be false with trailing: false, though calls wait to be dropped", () => {
      const limited = create({ callback: () => {}, ms: 100, leading: true, trailing: false });
      limited(1);
      limited(2);
      expect(limited.pending()).toBe(false);
      expect(pendingTimers()).toBe(1);
    });

    test("flush() should run the waiting call at once, with its this and arguments, and clear the timer", () => {
      const callback = vi.fn();
      const limited = create({ callback, ms: 100 });
      const self = { name: "self" };
      limited.call(self, "a");
      advanceTime(30);
      limited.call(self, "b", 2);
      limited.flush();
      expect(callback.mock.calls).toEqual([["b", 2]]);
      expect(callback.mock.contexts[0]).toBe(self);
      expect(pendingTimers()).toBe(0);
      advanceTime(1000);
      expect(callback).toHaveBeenCalledTimes(1);
    });

    test.each<Row>([
      // Nothing waits after the leading run: flush() ends the wait and runs
      // nothing; the call at 20 is still in the burst, so it waits
      [
        "flush() with nothing waiting ends the wait without running",
        { leading: true },
        [0, [10, "flush"], 20],
        [
          [0, 0],
          [120, 20],
        ],
      ],
      ["flush() with trailing: false drops the waiting call", { leading: true, trailing: false }, [0, 50, [60, "flush"]], [[0, 0]]],
      [
        "cancel() drops the waiting call, and the next call starts over",
        { leading: true },
        [0, 50, [60, "cancel"], 70],
        [
          [0, 0],
          [70, 70],
        ],
      ],
      [
        "cancel() starts maxWait over",
        { maxWait: 250 },
        [...every(50, 0, 200), [220, "cancel"], ...every(50, 250, 500)],
        [
          [500, 450],
          [600, 500],
        ],
      ],
    ])("%s", (_label, props, steps, expected) => {
      expectRuns(props, steps, expected);
    });

    test.each([
      ["flush()", "flush"],
      ["cancel()", "cancel"],
    ] as const)("%s should clear the timer, so no timer keeps the process alive", (_label, method) => {
      const limited = create({ callback: () => {}, ms: 100, leading: true });
      limited(1);
      limited(2);
      limited[method]();
      expect(pendingTimers()).toBe(0);
    });

    test("flush() and cancel() should do nothing before any call", () => {
      const callback = vi.fn();
      const limited = create({ callback, ms: 100 });
      limited.flush();
      limited.cancel();
      expect(pendingTimers()).toBe(0);
      advanceTime(1000);
      expect(callback).not.toHaveBeenCalled();
    });
  });

  describe("reentrancy", () => {
    test("with leading, a call from a trailing run may run at once, nested, as in lodash", () => {
      const runs: unknown[] = [];
      let limited: Limited | undefined;
      limited = create({
        callback: (value: unknown) => {
          runs.push(value);
          if (value === "second") limited?.("inner");
          expect(pendingTimers()).toBeLessThanOrEqual(1);
        },
        ms: 100,
        leading: true,
      });
      limited("first");
      advanceTime(50);
      limited("second");
      advanceTime(100);
      expect(runs).toEqual(["first", "second", "inner"]);
      advanceTime(1000);
      expect(runs).toEqual(["first", "second", "inner"]);
      expect(pendingTimers()).toBe(0);
    });

    test("flush() inside the callback should do nothing: the arguments were used", () => {
      const callback = vi.fn(() => limited.flush());
      const limited = create({ callback, ms: 100 });
      limited(1);
      advanceTime(100);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(pendingTimers()).toBe(0);
    });

    test("flush() inside the callback after a call should run that call, nested", () => {
      const runs: unknown[] = [];
      const limited = create({
        callback: (value: unknown) => {
          runs.push(value);
          if (value === 1) {
            limited("inner");
            limited.flush();
            expect(pendingTimers()).toBeLessThanOrEqual(1);
          }
        },
        ms: 100,
      });
      limited(1);
      advanceTime(100);
      expect(runs).toEqual([1, "inner"]);
      advanceTime(1000);
      expect(runs).toEqual([1, "inner"]);
      expect(pendingTimers()).toBe(0);
    });

    test("cancel() inside the callback should clear everything, and the run should end normally", () => {
      const runs: unknown[] = [];
      const limited = create({
        callback: (value: unknown) => {
          runs.push(value);
          limited("inner");
          limited.cancel();
        },
        ms: 100,
      });
      limited(1);
      expect(() => advanceTime(100)).not.toThrow();
      expect(limited.pending()).toBe(false);
      expect(pendingTimers()).toBe(0);
      advanceTime(1000);
      expect(runs).toEqual([1]);
    });
  });

  describe("the clock", () => {
    // Date.now() jumps (a system clock change) between the call and its timer
    test.each([-3_600_000, -1000, 1000])(
      "should run the waiting call on the timer already armed when the clock jumps by %o ms",
      (jump) => {
        const callback = vi.fn();
        const limited = create({ callback, ms: 100 });
        limited(1);
        advanceTime(30);
        shiftClock(jump);
        advanceTime(69);
        expect(callback).not.toHaveBeenCalled();
        advanceTime(1);
        expect(callback.mock.calls).toEqual([[1]]);
        expect(pendingTimers()).toBe(0);
      }
    );

    // A call that comes due while the timer is still armed (the clock went
    // back, so the time since the last call is negative). Without maxWait,
    // nothing runs in the call, even with leading: it takes the place of the
    // waiting call, and the timer decides, as in lodash
    test.each([false, true])(
      "should leave a call that comes due before the armed timer to that timer, with leading %o",
      (leading) => {
        const callback = vi.fn();
        const limited = create({ callback, ms: 100, leading });
        const a = { name: "a" };
        const b = { name: "b" };
        advanceTime(10);
        limited.call(a, "a");
        shiftClock(-1000);
        limited.call(b, "b");
        const inCall = leading ? [["a"]] : [];
        expect(callback.mock.calls).toEqual(inCall);
        advanceTime(99);
        expect(callback.mock.calls).toEqual(inCall);
        advanceTime(1);
        expect(callback.mock.calls).toEqual([...inCall, ["b"]]);
        expect(callback.mock.contexts.at(-1)).toBe(b);
        advanceTime(1000);
        expect(callback).toHaveBeenCalledTimes(inCall.length + 1);
        expect(pendingTimers()).toBe(0);
      }
    );

    test("should never give setTimeout a delay above ms, nor 0 or less, even when the clock jumps", () => {
      const delays = recordTimeoutDelays();
      const limited = create({ callback: () => {}, ms: 100, maxWait: 250, leading: true });
      for (const [wait, jump] of [
        [10, 0],
        [40, -3_600_000],
        [30, 1000],
        [60, -1000],
        [20, 50],
        [90, 0],
        [5, 3_600_000],
        [70, -30],
      ] as const) {
        limited(1);
        advanceTime(wait);
        shiftClock(jump);
      }
      advanceTime(1000);
      expect(delays().length).toBeGreaterThan(0);
      for (const delay of delays()) {
        expect(typeof delay).toBe("number");
        expect(delay as number).toBeGreaterThan(0);
        expect(delay as number).toBeLessThanOrEqual(100);
      }
    });

    test("should keep the delays of 2147483647 ms as they are, never above", () => {
      const delays = recordTimeoutDelays();
      const limited = create({ callback: () => {}, ms: 2147483647, maxWait: 2147483647 });
      limited(1);
      advanceTime(1000);
      limited(2);
      expect(delays().every((delay) => typeof delay === "number" && delay > 0 && delay <= 2147483647)).toBe(true);
    });
  });

  describe("validation", () => {
    describeLimitValidation(subject);
  });

  describe("signal", () => {
    describeLimitSignal(subject);
  });

  describe("errors", () => {
    describeLimitErrors(subject);
  });

  describe("against the reference model", () => {
    // Every valid pair of leading and trailing, with no maxWait, a maxWait
    // equal to ms and a longer one
    const FAMILIES = [
      { leading: false, trailing: true },
      { leading: true, trailing: true },
      { leading: true, trailing: false },
    ].flatMap((edges) =>
      (["none", "equal", "longer"] as const).map((maxWait) => ({
        label: `leading ${edges.leading}, trailing ${edges.trailing}, maxWait ${maxWait}`,
        ...edges,
        maxWait,
      }))
    );

    const configs = (family: (typeof FAMILIES)[number]) => (r: { int(low: number, high: number): number }) => {
      const ms = r.int(1, 6);
      const config: DebounceConfig = { ms, leading: family.leading, trailing: family.trailing };
      if (family.maxWait === "equal") config.maxWait = ms;
      if (family.maxWait === "longer") config.maxWait = ms + r.int(1, 6);
      return config;
    };

    const check = (seed: number, count: number, family: (typeof FAMILIES)[number], throws: boolean) =>
      schedules(seed, count, configs(family)).flatMap(({ config, ops }) => {
        const actual = runSchedule(
          (callback) => create({ callback, ...config }),
          ops,
          config.ms + (config.maxWait ?? 0),
          throws
        );
        vi.clearAllTimers();
        return differences(config, ops, actual, debounceModel(ops, config));
      });

    test.each(FAMILIES.map((family, index) => [family.label, family, index] as const))(
      "should run, wait and time like the model on 1,000 seeded schedules: %s",
      (_label, family, index) => {
        expect(check(46_000 + index, 1000, family, false).slice(0, 5)).toEqual([]);
      }
    );

    test.each(FAMILIES.map((family, index) => [family.label, family, index] as const))(
      "should keep the same state when the callback always throws, on 200 seeded schedules: %s",
      (_label, family, index) => {
        expect(check(46_100 + index, 200, family, true).slice(0, 5)).toEqual([]);
      }
    );
  });
});
