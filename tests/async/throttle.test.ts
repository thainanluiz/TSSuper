import { describe, expect, test, vi } from "vitest";
import { differences, runSchedule, schedules, throttleGuarantees, type Limited } from "../helpers/limitFuzz";
import { debounceModel, throttleModel, type Op, type ThrottleConfig } from "../helpers/limitModels";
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
const throttle = ((...args: Parameters<typeof async.throttle>) => async.throttle(...args)) as typeof async.throttle;
const create = withAnyArgs(throttle) as (...args: unknown[]) => Limited;
const subject: LimitSubject = { name: "throttle", create };

type Row = readonly [label: string, props: Record<string, unknown>, steps: readonly Step[], runs: Array<[number, unknown]>];

/** Each row: what happens with ms 100, as [time of the run, time of the call] */
function expectRuns(props: Record<string, unknown>, steps: readonly Step[], expected: Array<[number, unknown]>): void {
  const { runs, mostTimers } = playSchedule(create, props, steps);
  expect(runs).toEqual(expected);
  expect(mostTimers).toBeLessThanOrEqual(1);
  expect(pendingTimers()).toBe(0);
}

/** A function that records its runs as [time since now, argument] */
function recorded(props: Record<string, unknown>, onRun?: (value: unknown, limited: Limited) => void) {
  const start = Date.now();
  const runs: Array<[number, unknown]> = [];
  const limited: Limited = create({
    callback: (value: unknown) => {
      runs.push([Date.now() - start, value]);
      onRun?.(value, limited);
      expect(pendingTimers()).toBeLessThanOrEqual(1);
    },
    ms: 100,
    ...props,
  });
  return { runs, limited };
}

describe("throttle", () => {
  useFakeTimers();

  describe("leading and trailing, the default", () => {
    test.each<Row>([
      [
        "the first call runs at once; the last call of the window runs at its end, and opens the next",
        {},
        [0, 50, 150],
        [
          [0, 0],
          [100, 50],
          [200, 150],
        ],
      ],
      [
        "a burst that never stops runs exactly every ms",
        {},
        every(10, 0, 500),
        [
          [0, 0],
          [100, 90],
          [200, 190],
          [300, 290],
          [400, 390],
          [500, 490],
          [600, 500],
        ],
      ],
      [
        "with nothing waiting at its end, the window closes, and the next call runs at once",
        {},
        [0, 150],
        [
          [0, 0],
          [150, 150],
        ],
      ],
    ])("%s", (_label, props, steps, expected) => {
      expectRuns(props, steps, expected);
    });

    test("should run the first call inside the call, synchronously", () => {
      const callback = vi.fn();
      create({ callback, ms: 100 })("now");
      expect(callback.mock.calls).toEqual([["now"]]);
    });

    test("should run the end of the window with the this and every argument of the last call", () => {
      const callback = vi.fn();
      const limited = create({ callback, ms: 100 });
      const first = { name: "first" };
      const last = { name: "last" };
      limited.call(first, "a");
      limited.call(first, "ab", 1);
      limited.call(last, "abc", 2, undefined);
      advanceTime(100);
      expect(callback.mock.calls).toEqual([["a"], ["abc", 2, undefined]]);
      expect(callback.mock.contexts).toEqual([first, last]);
      expect(callback.mock.contexts[1]).toBe(last);
    });
  });

  describe("leading: false", () => {
    test.each<Row>([
      [
        "the first call opens the window without running, and runs at its end",
        { leading: false },
        [0, 50, 150],
        [
          [100, 50],
          [200, 150],
        ],
      ],
      ["a single call runs ms later", { leading: false }, [0], [[100, 0]]],
    ])("%s", (_label, props, steps, expected) => {
      expectRuns(props, steps, expected);
    });
  });

  describe("trailing: false", () => {
    test.each<Row>([
      [
        "the calls inside the window are dropped",
        { trailing: false },
        [0, 50, 150],
        [
          [0, 0],
          [150, 150],
        ],
      ],
      [
        "a burst that never stops runs once every window, with the first call after it",
        { trailing: false },
        every(30, 0, 300),
        [
          [0, 0],
          [120, 120],
          [240, 240],
        ],
      ],
    ])("%s", (_label, props, steps, expected) => {
      expectRuns(props, steps, expected);
    });
  });

  // No timer fires while a synchronous loop runs: only Date.now() moves. A
  // call that finds its window over does what the timer would have done
  describe("in a busy loop", () => {
    function inLoop(props: Record<string, unknown>, times: readonly number[], flushAt?: number) {
      const { runs, limited } = recorded(props);
      busyLoop(times, (t) => (t === flushAt ? limited.flush() : limited(t)));
      const inside = runs.length;
      advanceTime(1000);
      return { runs, inside };
    }

    test("should run inside the calls about every ms, and the last call at the end of its window", () => {
      const { runs, inside } = inLoop({}, every(10, 0, 350));
      expect(runs).toEqual([
        [0, 0],
        [100, 100],
        [200, 200],
        [300, 300],
        [400, 350],
      ]);
      expect(inside).toBe(4);
    });

    test("with leading: false, a call that finds a waiting call late runs at once, with its own argument", () => {
      const { runs, inside } = inLoop({ leading: false }, every(10, 0, 350));
      expect(runs).toEqual([
        [100, 100],
        [200, 200],
        [300, 300],
        [400, 350],
      ]);
      expect(inside).toBe(3);
    });

    // The window from the flush at 50 ended at 150 with nothing waiting:
    // it would have closed, so the call at 250 is the first of a new window
    test("with leading: false, a call that finds the window over and nothing waiting opens a new window", () => {
      const { runs, inside } = inLoop({ leading: false }, [0, 50, 250], 50);
      expect(runs).toEqual([
        [50, 0],
        [350, 250],
      ]);
      expect(inside).toBe(1);
    });

    test("with leading, a call that finds the window over and nothing waiting runs at once", () => {
      const { runs, inside } = inLoop({}, [0, 50, 250], 50);
      expect(runs).toEqual([
        [0, 0],
        [250, 250],
      ]);
      expect(inside).toBe(2);
    });
  });

  describe("cancel, flush and pending", () => {
    test.each<Row>([
      [
        "flush() runs the waiting call, and the next window counts from that run",
        {},
        [0, 30, [50, "flush"], 80],
        [
          [0, 0],
          [50, 30],
          [150, 80],
        ],
      ],
      [
        "flush() with nothing waiting does nothing, and the window goes on",
        {},
        [0, [20, "flush"], 50],
        [
          [0, 0],
          [100, 50],
        ],
      ],
      [
        "flush() with trailing: false does nothing",
        { trailing: false },
        [0, 50, [60, "flush"], 120],
        [
          [0, 0],
          [120, 120],
        ],
      ],
      [
        "cancel() drops the waiting call, and the next call runs at once",
        {},
        [0, 50, [60, "cancel"], 70],
        [
          [0, 0],
          [70, 70],
        ],
      ],
      ["cancel() with leading: false: the next call opens a new window", { leading: false }, [0, 50, [60, "cancel"], 70], [[170, 70]]],
    ])("%s", (_label, props, steps, expected) => {
      expectRuns(props, steps, expected);
    });

    test("pending() should say whether a call waits: whether flush() would run the callback", () => {
      const limited = create({ callback: () => {}, ms: 100 });
      expect(limited.pending()).toBe(false);
      limited(1);
      // It ran at once: the window is open, but nothing waits
      expect(limited.pending()).toBe(false);
      expect(pendingTimers()).toBe(1);
      limited(2);
      expect(limited.pending()).toBe(true);
      advanceTime(100);
      expect(limited.pending()).toBe(false);
      limited(3);
      expect(limited.pending()).toBe(true);
      limited.flush();
      expect(limited.pending()).toBe(false);
      limited(4);
      limited.cancel();
      expect(limited.pending()).toBe(false);
      expect(pendingTimers()).toBe(0);
    });

    test("pending() should be true for the first call with leading: false, and never with trailing: false", () => {
      const waits = create({ callback: () => {}, ms: 100, leading: false });
      waits(1);
      expect(waits.pending()).toBe(true);
      const drops = create({ callback: () => {}, ms: 100, trailing: false });
      drops(1);
      drops(2);
      expect(drops.pending()).toBe(false);
    });

    test("cancel() should clear the timer, so no timer keeps the process alive", () => {
      const limited = create({ callback: () => {}, ms: 100 });
      limited(1);
      limited(2);
      limited.cancel();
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
    test("a call from inside the callback should wait: the window opened before the run", () => {
      const { runs, limited } = recorded({}, (value, self) => {
        if (value === "first") self("inner");
      });
      limited("first");
      expect(runs).toEqual([[0, "first"]]);
      advanceTime(1000);
      expect(runs).toEqual([
        [0, "first"],
        [100, "inner"],
      ]);
      expect(pendingTimers()).toBe(0);
    });

    test("flush() inside the callback should do nothing: the arguments were used", () => {
      const { runs, limited } = recorded({}, (_value, self) => self.flush());
      limited(1);
      advanceTime(1000);
      expect(runs).toEqual([[0, 1]]);
      expect(pendingTimers()).toBe(0);
    });

    test("flush() inside the callback after a call should run that call, nested, and the window counts from it", () => {
      const { runs, limited } = recorded({}, (value, self) => {
        if (value === 1) {
          self("inner");
          self.flush();
        }
      });
      limited(1);
      expect(runs).toEqual([
        [0, 1],
        [0, "inner"],
      ]);
      advanceTime(50);
      limited(2);
      advanceTime(1000);
      expect(runs).toEqual([
        [0, 1],
        [0, "inner"],
        [100, 2],
      ]);
      expect(pendingTimers()).toBe(0);
    });

    test("cancel() inside the callback should clear everything, and the run should end normally", () => {
      const { runs, limited } = recorded({}, (value, self) => {
        if (value === 2) {
          self("inner");
          self.cancel();
        }
      });
      limited(1);
      limited(2);
      expect(() => advanceTime(100)).not.toThrow();
      expect(limited.pending()).toBe(false);
      expect(pendingTimers()).toBe(0);
      // Nothing is left of the window either: the next call runs at once
      advanceTime(10);
      limited(3);
      expect(runs).toEqual([
        [0, 1],
        [100, 2],
        [110, 3],
      ]);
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
        limited(2);
        advanceTime(30);
        shiftClock(jump);
        advanceTime(69);
        expect(callback.mock.calls).toEqual([[1]]);
        advanceTime(1);
        expect(callback.mock.calls).toEqual([[1], [2]]);
      }
    );

    test("should count a window that starts in the future, after the clock went back, as over", () => {
      const callback = vi.fn();
      const limited = create({ callback, ms: 100 });
      limited(1);
      shiftClock(-1000);
      limited(2);
      expect(callback.mock.calls).toEqual([[1], [2]]);
    });

    test("should never give setTimeout a delay above ms, nor 0 or less, even when the clock jumps", () => {
      const delays = recordTimeoutDelays();
      const limited = create({ callback: () => {}, ms: 100 });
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
    const FAMILIES = [
      { leading: true, trailing: true },
      { leading: true, trailing: false },
      { leading: false, trailing: true },
    ].map((edges) => ({ label: `leading ${edges.leading}, trailing ${edges.trailing}`, ...edges }));

    /**
     * What differs from the model in the runs and pending(), and the
     * guarantees that fail. The timers are not compared one by one: a window
     * may or may not keep a timer when nothing waits, but there is never more
     * than one, and none at the end.
     */
    const problems = (config: ThrottleConfig, ops: readonly Op[], throws: boolean) => {
      const actual = runSchedule((callback) => create({ callback, ...config }), ops, config.ms, throws);
      vi.clearAllTimers();
      const found = [
        ...differences(config, ops, { ...actual, timers: [] }, { ...throttleModel(ops, config), timers: [] }),
        ...throttleGuarantees(config, ops, actual),
      ];
      if (actual.timers.at(-1) !== 0) found.push(`${JSON.stringify(config)}: a timer was left at the end`);
      return found;
    };

    const configs =
      (family: (typeof FAMILIES)[number]) =>
      (r: { int(low: number, high: number): number }): ThrottleConfig => ({
        ms: r.int(1, 6),
        leading: family.leading,
        trailing: family.trailing,
      });

    test.each(FAMILIES.map((family, index) => [family.label, family, index] as const))(
      "should run like the model and keep its guarantees on 2,000 seeded schedules: %s",
      (_label, family, index) => {
        const found = schedules(46_200 + index, 2000, configs(family)).flatMap(({ config, ops }) =>
          problems(config, ops, false)
        );
        expect(found.slice(0, 5)).toEqual([]);
      }
    );

    test.each(FAMILIES.map((family, index) => [family.label, family, index] as const))(
      "should keep the same state when the callback always throws, on 200 seeded schedules: %s",
      (_label, family, index) => {
        const found = schedules(46_300 + index, 200, configs(family)).flatMap(({ config, ops }) =>
          problems(config, ops, true)
        );
        expect(found.slice(0, 5)).toEqual([]);
      }
    );

    // The promise of the documentation: with trailing: false, throttle runs
    // the same calls at the same times as lodash 4.17.21
    test("with trailing: false, should run like lodash's throttle on 2,000 seeded schedules", () => {
      const found = schedules(46_400, 2000, configs(FAMILIES[1] as (typeof FAMILIES)[number])).flatMap(({ config, ops }) => {
        const actual = runSchedule((callback) => create({ callback, ...config }), ops, config.ms);
        vi.clearAllTimers();
        const lodash = debounceModel(ops, { ...config, maxWait: config.ms }, true);
        return differences(config, ops, { ...actual, timers: [] }, { ...lodash, timers: [] });
      });
      expect(found.slice(0, 5)).toEqual([]);
    });
  });
});
