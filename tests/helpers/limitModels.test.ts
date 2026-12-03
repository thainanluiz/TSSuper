/**
 * Self-tests of the reference models of debounce and throttle: the seeded
 * tests trust them, so they must be right on cases worked out by hand.
 */
import { describe, expect, test } from "vitest";
import { schedules, throttleGuarantees } from "./limitFuzz";
import { debounceModel, throttleModel, type Op, type Outcome } from "./limitModels";

/** A schedule from `[t, kind]` pairs; the ids are the positions */
const ops = (...items: Array<[number, Op["kind"]]>): Op[] => items.map(([t, kind], id) => ({ t, kind, id }));
const calls = (...times: number[]): Op[] => ops(...times.map((t): [number, Op["kind"]] => [t, "call"]));
const runs = (outcome: Outcome) => outcome.runs.map(({ t, id, from }) => `${t}:#${id}(${from})`);

describe("debounceModel", () => {
  test("trailing only: one run, ms after the last call, with its arguments", () => {
    const outcome = debounceModel(calls(0, 1, 2), { ms: 5, leading: false, trailing: true });
    expect(runs(outcome)).toEqual(["7:#2(timer)"]);
    expect(outcome.timers).toEqual([1, 1, 1, 0]);
  });

  test("leading and trailing: one call runs once, in the call", () => {
    const outcome = debounceModel(calls(0), { ms: 5, leading: true, trailing: true });
    expect(runs(outcome)).toEqual(["0:#0(call)"]);
    expect(outcome.timers).toEqual([1, 0]);
  });

  test("leading and trailing: a second call in the wait runs at its end", () => {
    expect(runs(debounceModel(calls(0, 2), { ms: 5, leading: true, trailing: true }))).toEqual([
      "0:#0(call)",
      "7:#1(timer)",
    ]);
  });

  test("leading only: the calls in the wait are dropped, and the next burst runs at once", () => {
    expect(runs(debounceModel(calls(0, 2, 4, 20), { ms: 5, leading: true, trailing: false }))).toEqual([
      "0:#0(call)",
      "20:#3(call)",
    ]);
  });

  test("maxWait: a burst that never stops runs every maxWait", () => {
    const outcome = debounceModel(calls(0, 2, 4, 6, 8, 10), { ms: 4, leading: false, trailing: true, maxWait: 6 });
    expect(runs(outcome)).toEqual(["6:#2(timer)", "12:#5(timer)"]);
    expect(outcome.timers).toEqual([1, 1, 1, 1, 1, 1, 0]);
  });

  test("flush() runs the waiting call and ends the wait; pending() says if a call waits", () => {
    const outcome = debounceModel(ops([0, "call"], [1, "call"], [1, "pending"], [2, "flush"], [2, "pending"]), {
      ms: 5,
      leading: false,
      trailing: true,
    });
    expect(runs(outcome)).toEqual(["2:#1(flush)"]);
    expect(outcome.pendings).toEqual([true, false]);
    expect(outcome.timers).toEqual([1, 1, 1, 0, 0, 0]);
  });

  test("after a leading run, nothing waits: pending() is false while the wait goes on", () => {
    const outcome = debounceModel(ops([0, "call"], [1, "pending"]), { ms: 5, leading: true, trailing: true });
    expect(outcome.pendings).toEqual([false]);
    expect(outcome.timers).toEqual([1, 1, 0]);
  });

  test("cancel() drops the waiting call, and the next call starts over with leading", () => {
    const outcome = debounceModel(ops([0, "call"], [1, "call"], [2, "cancel"], [3, "call"]), {
      ms: 5,
      leading: true,
      trailing: true,
    });
    expect(runs(outcome)).toEqual(["0:#0(call)", "3:#3(call)"]);
    expect(outcome.timers).toEqual([1, 1, 0, 1, 0]);
  });

  // The schedule where lodash 4.17.21 and the clean rule part: after the
  // flush() at 12, the call at 13 opens a wait without running. lodash arms
  // its timer for the full ms (15); the clean rule runs it as soon as maxWait
  // has passed since the run at 12 (14)
  test("lodashTiming: the wait opened without a run ends ms after that call, not as soon as maxWait has passed", () => {
    const schedule = ops([5, "call"], [5, "call"], [8, "call"], [12, "call"], [12, "flush"], [13, "call"], [16, "call"]);
    const config = { ms: 2, leading: false, trailing: true, maxWait: 2 };
    expect(runs(debounceModel(schedule, config))).toEqual([
      "7:#1(timer)",
      "10:#2(timer)",
      "12:#3(flush)",
      "14:#5(timer)",
      "18:#6(timer)",
    ]);
    expect(runs(debounceModel(schedule, config, true))).toEqual([
      "7:#1(timer)",
      "10:#2(timer)",
      "12:#3(flush)",
      "15:#5(timer)",
      "18:#6(timer)",
    ]);
  });
});

describe("throttleModel", () => {
  // The example of the specification: lodash runs at 0, 100 and 150
  test.each<readonly [label: string, leading: boolean, trailing: boolean, expected: string[]]>([
    ["leading and trailing", true, true, ["0:#0(call)", "100:#1(timer)", "200:#2(timer)"]],
    ["leading only", true, false, ["0:#0(call)", "150:#2(call)"]],
    ["trailing only", false, true, ["100:#1(timer)", "200:#2(timer)"]],
  ])("ms 100, calls at 0, 50 and 150, %s", (_label, leading, trailing, expected) => {
    expect(runs(throttleModel(calls(0, 50, 150), { ms: 100, leading, trailing }))).toEqual(expected);
  });

  test("flush() runs the waiting call, and the next window counts from that run", () => {
    const outcome = throttleModel(ops([0, "call"], [3, "call"], [5, "flush"], [6, "pending"], [8, "call"], [9, "pending"]), {
      ms: 10,
      leading: true,
      trailing: true,
    });
    expect(runs(outcome)).toEqual(["0:#0(call)", "5:#1(flush)", "15:#4(timer)"]);
    expect(outcome.pendings).toEqual([false, true]);
    expect(outcome.timers).toEqual([1, 1, 1, 1, 1, 1, 0]);
  });

  test("flush() with nothing waiting does nothing, and the window goes on", () => {
    expect(runs(throttleModel(ops([0, "call"], [2, "flush"], [4, "call"]), { ms: 10, leading: true, trailing: true }))).toEqual([
      "0:#0(call)",
      "10:#2(timer)",
    ]);
  });

  test("keeps its guarantees on 20,000 seeded schedules", () => {
    const found = schedules(20261203, 20_000, (r) => {
      const leading = r.unit() < 0.5;
      return { ms: r.int(1, 6), leading, trailing: leading ? r.unit() < 0.5 : true };
    }).flatMap(({ config, ops }) => throttleGuarantees(config, ops, throttleModel(ops, config)));
    expect(found.slice(0, 5)).toEqual([]);
  });

  // The specification promises that throttle with trailing: false runs
  // exactly like lodash 4.17.21, which is debounce with maxWait = ms. The
  // timers can differ after a flush() (the window of throttle goes on)
  test("with trailing: false, runs like lodash's throttle on 2,000 seeded schedules", () => {
    const found = schedules(20261204, 2000, (r) => ({ ms: r.int(1, 6), leading: true, trailing: false }))
      .map(({ config, ops }) => ({
        ops,
        throttle: runs(throttleModel(ops, config)).join(" "),
        lodash: runs(debounceModel(ops, { ...config, maxWait: config.ms }, true)).join(" "),
      }))
      .filter(({ throttle, lodash }) => throttle !== lodash);
    expect(found.slice(0, 3)).toEqual([]);
  });
});
