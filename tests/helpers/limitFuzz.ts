/**
 * Seeded schedules of calls, flush(), cancel() and pending(), run on the fake
 * clock against debounce or throttle and compared with a reference model
 * (limitModels.ts). Use inside `useFakeTimers()`.
 */
import { random } from "./generators";
import type { Op, Outcome, Run, RunPlace } from "./limitModels";
import { advanceTime, pendingTimers } from "./timers";

/** The members every debounced or throttled function has */
export type Limited = {
  (this: unknown, ...args: unknown[]): void;
  cancel(): void;
  flush(): void;
  pending(): boolean;
};

/** Each call goes with one of these as `this`, by its id */
export const THIS_VALUES: readonly object[] = [{ name: "first" }, { name: "second" }, { name: "third" }];

const thisOf = (id: number) => THIS_VALUES[id % THIS_VALUES.length];

/**
 * `count` seeded schedules, each with its configuration. A schedule has 2 to
 * 30 operations: 75% calls, 10% pending(), 8% flush() and 7% cancel(), a
 * quarter of them in the same millisecond as the one before, the others 1 to
 * `2 * ms + 2` ms later, so many fall right on a boundary.
 */
export function schedules<C extends { ms: number }>(
  seed: number,
  count: number,
  makeConfig: (r: ReturnType<typeof random>) => C
): Array<{ config: C; ops: Op[] }> {
  const r = random(seed);
  return Array.from({ length: count }, () => {
    const config = makeConfig(r);
    const ops: Op[] = [];
    let t = 0;
    const length = r.int(2, 30);
    for (let id = 0; id < length; id++) {
      t += r.unit() < 0.25 ? 0 : r.int(1, 2 * config.ms + 2);
      const kind = r.unit();
      ops.push({ t, id, kind: kind < 0.75 ? "call" : kind < 0.85 ? "pending" : kind < 0.93 ? "flush" : "cancel" });
    }
    return { config, ops };
  });
}

/**
 * Run a schedule on the fake clock. `create` makes the function under test
 * from the callback. Each call passes its id as the only argument, with
 * `this` from THIS_VALUES. With `throws`, the callback throws on every run;
 * the errors (out of the call, flush() or the timers) are caught and ignored,
 * so the outcome shows whether the state stayed right.
 */
export function runSchedule(create: (callback: (this: unknown, ...args: unknown[]) => void) => Limited, ops: readonly Op[], longest: number, throws = false): Outcome & { wrongCalls: string[] } {
  const outcome: Outcome & { wrongCalls: string[] } = { runs: [], pendings: [], timers: [], wrongCalls: [] };
  const start = Date.now();
  let from: RunPlace = "timer";
  const limited = create(function (this: unknown, ...args: unknown[]) {
    const id = args[0] as number;
    outcome.runs.push({ t: Date.now() - start, id, from });
    if (this !== thisOf(id) || args.length !== 1) {
      outcome.wrongCalls.push(`the run of call ${id} got this ${JSON.stringify(this)} and ${args.length} arguments`);
    }
    if (throws) throw new Error(`run of call ${id}`);
  });
  const attempt = (fn: () => void) => {
    try {
      fn();
    } catch (error) {
      if (!throws) throw error;
    }
  };

  for (const op of ops) {
    from = "timer";
    attempt(() => advanceTime(start + op.t - Date.now()));
    if (op.kind === "call") {
      from = "call";
      attempt(() => limited.call(thisOf(op.id), op.id));
    } else if (op.kind === "flush") {
      from = "flush";
      attempt(() => limited.flush());
    } else if (op.kind === "cancel") {
      limited.cancel();
    } else {
      outcome.pendings.push(limited.pending());
    }
    outcome.timers.push(pendingTimers());
  }
  from = "timer";
  attempt(() => advanceTime(3 * longest + 2));
  outcome.timers.push(pendingTimers());
  return outcome;
}

const showRuns = (runs: readonly Run[]) => runs.map(({ t, id, from }) => `${t}:#${id}(${from})`).join(" ");
const showOps = (ops: readonly Op[]) =>
  ops.map(({ t, id, kind }) => (kind === "call" ? `${t}:call#${id}` : `${t}:${kind}`)).join(" ");

/**
 * The differences between what the function did and what the model expects,
 * as text, or an empty array. Pass it to `expect(...).toEqual([])`.
 */
export function differences(config: unknown, ops: readonly Op[], actual: Outcome & { wrongCalls: string[] }, expected: Outcome): string[] {
  const found: string[] = [...actual.wrongCalls];
  const where = `${JSON.stringify(config)} [${showOps(ops)}]`;
  if (showRuns(actual.runs) !== showRuns(expected.runs)) {
    found.push(`${where}: runs ${showRuns(actual.runs)}; expected ${showRuns(expected.runs)}`);
  }
  if (actual.pendings.join() !== expected.pendings.join()) {
    found.push(`${where}: pending() gave ${actual.pendings.join()}; expected ${expected.pendings.join()}`);
  }
  if (actual.timers.join() !== expected.timers.join()) {
    found.push(`${where}: timers after each operation ${actual.timers.join()}; expected ${expected.timers.join()}`);
  }
  return found;
}

/**
 * The guarantees of throttle, checked on what the function did, apart from
 * any model: two runs are never less than `ms` apart, unless the second is a
 * flush() or a cancel() came between them; with trailing, the last call runs
 * unless a cancel() came after it; never more than one timer.
 */
export function throttleGuarantees(config: { ms: number; trailing: boolean }, ops: readonly Op[], actual: Outcome): string[] {
  const found: string[] = [];
  const where = `${JSON.stringify(config)} [${showOps(ops)}]`;
  const cancels = ops.filter((op) => op.kind === "cancel");
  for (let i = 1; i < actual.runs.length; i++) {
    const before = actual.runs[i - 1] as Run;
    const after = actual.runs[i] as Run;
    const cancelled = cancels.some((op) => op.t >= before.t && op.t <= after.t);
    if (after.t - before.t < config.ms && after.from !== "flush" && !cancelled) {
      found.push(`${where}: runs at ${before.t} and ${after.t}, less than ${config.ms} ms apart`);
    }
  }
  const lastCall = ops.filter((op) => op.kind === "call").at(-1);
  if (config.trailing && lastCall !== undefined && !cancels.some((op) => op.id > lastCall.id)) {
    if (!actual.runs.some((run) => run.id === lastCall.id)) found.push(`${where}: the last call never ran`);
  }
  if (actual.timers.some((timers) => timers > 1)) found.push(`${where}: more than one timer at once`);
  return found;
}
