/**
 * Reference models of debounce and throttle, for the seeded tests that compare
 * them with the real functions. A model uses no timer: it walks the integer
 * milliseconds and, at each one, first does what a timer due then would do,
 * then applies the operations of that millisecond in order. The functions
 * under test chain timers and reschedule by the time left, so a bug in that
 * machinery (a timer rearmed with the wrong delay, a clearTimeout left out)
 * shows as a difference.
 *
 * Both models assume timers that fire on time. A clock that jumps, or a busy
 * loop that keeps the timers from firing, is left to the tables of the tests.
 */

/** One operation of a schedule, at `t` ms from its start */
export type Op = { t: number; kind: "call" | "flush" | "cancel" | "pending"; id: number };

/** Where a run of the callback happened */
export type RunPlace = "call" | "timer" | "flush";

/** A run of the callback: when, with the arguments of which call, from where */
export type Run = { t: number; id: number; from: RunPlace };

export type Outcome = {
  runs: Run[];
  /** What each "pending" operation returned */
  pendings: boolean[];
  /** The timers scheduled after each operation, then at the very end */
  timers: number[];
};

export type DebounceConfig = { ms: number; leading: boolean; trailing: boolean; maxWait?: number };
export type ThrottleConfig = { ms: number; leading: boolean; trailing: boolean };

/**
 * debounce: the waiting call runs at the first moment when `ms` has passed
 * since the last call or, with `maxWait`, `maxWait` since the last run. With
 * `lodashTiming`, a wait that a call opens without running can't end before
 * that call + `ms`, as in lodash 4.17.21 (whose throttle with `trailing:
 * false` this then reproduces); without it, the clean rule above.
 */
export function debounceModel(ops: readonly Op[], config: DebounceConfig, lodashTiming = false): Outcome {
  const { ms, leading, trailing } = config;
  const maxing = config.maxWait !== undefined;
  const maxWait = maxing ? (config.maxWait as number) : Infinity;
  const outcome: Outcome = { runs: [], pendings: [], timers: [] };
  let open = false; // a wait is open: the function has its timer
  let lastCall: number | undefined;
  let lastRun = -Infinity;
  let waiting: number | undefined; // the call that has not run yet
  let firstCheck = -Infinity;

  const due = (t: number) =>
    lastCall === undefined || t - lastCall >= ms || t - lastCall < 0 || (maxing && t - lastRun >= maxWait);
  const run = (t: number, from: RunPlace) => {
    outcome.runs.push({ t, id: waiting as number, from });
    lastRun = t;
    waiting = undefined;
  };
  // The end of a wait: the waiting call runs, with trailing, or is dropped
  const end = (t: number, from: RunPlace) => {
    open = false;
    if (trailing && waiting !== undefined) run(t, from);
    else waiting = undefined;
  };

  walk(ops, ms + (maxing ? maxWait : 0), outcome, () => open, {
    timer(t) {
      if (open && t >= firstCheck && due(t)) end(t, "timer");
    },
    call(t, id) {
      const running = due(t);
      waiting = id;
      lastCall = t;
      if (running && !open) {
        open = true;
        lastRun = t;
        firstCheck = t;
        if (leading) run(t, "call");
      } else if (running && maxing) {
        run(t, "call");
        firstCheck = lodashTiming ? t + ms : t;
      } else if (!open) {
        open = true;
        firstCheck = lodashTiming ? t + ms : t;
      }
    },
    flush(t) {
      if (open) end(t, "flush");
    },
    cancel() {
      open = false;
      waiting = undefined;
      lastCall = undefined;
      lastRun = -Infinity;
    },
    pending: () => trailing && waiting !== undefined,
  });
  return outcome;
}

/**
 * throttle: every run opens a window of `ms`. A call outside a window runs at
 * once (or, without `leading`, opens a window and waits); a call inside one
 * waits. At the end of the window, the last waiting call runs (with
 * `trailing`) and opens the next window; with nothing waiting, the window
 * closes. `flush()` runs the waiting call, and the next window counts from
 * that run; with nothing waiting, it does nothing.
 */
export function throttleModel(ops: readonly Op[], config: ThrottleConfig): Outcome {
  const { ms, leading, trailing } = config;
  const outcome: Outcome = { runs: [], pendings: [], timers: [] };
  let windowEnd: number | undefined; // undefined: no window
  let waiting: number | undefined;

  const run = (t: number, id: number, from: RunPlace) => {
    outcome.runs.push({ t, id, from });
    waiting = undefined;
    windowEnd = t + ms;
  };

  walk(ops, ms, outcome, () => windowEnd !== undefined, {
    timer(t) {
      if (windowEnd === undefined || t < windowEnd) return;
      if (trailing && waiting !== undefined) run(t, waiting, "timer");
      else {
        windowEnd = undefined;
        waiting = undefined;
      }
    },
    call(t, id) {
      if (windowEnd !== undefined) waiting = id;
      else if (leading) run(t, id, "call");
      else {
        windowEnd = t + ms;
        waiting = id;
      }
    },
    flush(t) {
      if (trailing && waiting !== undefined) run(t, waiting, "flush");
    },
    cancel() {
      windowEnd = undefined;
      waiting = undefined;
    },
    pending: () => trailing && waiting !== undefined,
  });
  return outcome;
}

type Steps = {
  timer(t: number): void;
  call(t: number, id: number): void;
  flush(t: number): void;
  cancel(): void;
  pending(): boolean;
};

/** Walk the milliseconds of a schedule, and long enough after it for every wait to end */
function walk(ops: readonly Op[], longest: number, outcome: Outcome, hasTimer: () => boolean, steps: Steps): void {
  const last = ops.at(-1)?.t ?? 0;
  let next = 0;
  for (let t = ops[0]?.t ?? 0; t <= last + 3 * longest + 2; t++) {
    steps.timer(t);
    for (; next < ops.length && (ops[next] as Op).t === t; next++) {
      const op = ops[next] as Op;
      if (op.kind === "call") steps.call(t, op.id);
      else if (op.kind === "flush") steps.flush(t);
      else if (op.kind === "cancel") steps.cancel();
      else outcome.pendings.push(steps.pending());
      outcome.timers.push(hasTimer() ? 1 : 0);
    }
  }
  outcome.timers.push(hasTimer() ? 1 : 0);
}
