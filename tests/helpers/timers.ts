/**
 * Fake timer helpers. Every timer call to the test runner lives here, so the
 * tests do not depend on one runner's timer API.
 */
import { afterEach, beforeEach, expect, vi } from "vitest";

// Puts back the setTimeout that recordTimeoutDelays wrapped
let restoreTimeout: (() => void) | undefined;

// The real setImmediate, kept when this file loads, before any test fakes the
// timers (the fake timers replace setImmediate too)
const realSetImmediate = globalThis.setImmediate;

/**
 * Use fake timers (including a fake `Date.now`) in every test of the
 * enclosing `describe` block, and drop any timer a test leaves behind.
 * The runner's defaults apply: timers, `Date` and `performance` are fake,
 * while `queueMicrotask`, `process.nextTick` and promise callbacks stay real.
 */
export function useFakeTimers(): void {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    // The wrapper of recordTimeoutDelays wraps the fake setTimeout, so it has
    // to go before the real timers come back; removed later, it would put the
    // fake one back
    restoreTimeout?.();
    restoreTimeout = undefined;
    vi.clearAllTimers();
    vi.useRealTimers();
  });
}

/**
 * Record the delay passed to every `setTimeout` call from now on, until the
 * end of the test (the timers still run on the fake clock). The fake clock
 * runs a negative delay as 0, so this is how a test sees the delay asked for.
 * Use only inside `useFakeTimers()`.
 *
 * A plain wrapper, not `vi.spyOn`: with `restoreMocks`, the runner restores
 * every spy again before the next test, and a spy of the fake setTimeout
 * would then put that dead fake back, so a later test on real timers would
 * wait forever.
 */
export function recordTimeoutDelays(): () => unknown[] {
  const delays: unknown[] = [];
  const fake = globalThis.setTimeout;
  const recording = (...args: unknown[]) => {
    delays.push(args[1]);
    return (fake as (...args: unknown[]) => unknown)(...args);
  };
  globalThis.setTimeout = Object.assign(recording, fake) as unknown as typeof setTimeout;
  restoreTimeout = () => {
    globalThis.setTimeout = fake;
  };
  return () => [...delays];
}

/** Move the fake clock forward, running every timer due in that time. */
export function advanceTime(ms: number): void {
  vi.advanceTimersByTime(ms);
}

/**
 * Like `advanceTime`, but lets promise callbacks run between timers, so a
 * timer that settles a promise can schedule new timers within the same move.
 */
export async function advanceTimeAsync(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
}

/**
 * Jump the clock seen by `Date.now()` by `ms` (negative goes back) without
 * running any timer. Inside a callback, it simulates `ms` of synchronous work
 * for code that measures time with `Date.now()`. Timers already scheduled
 * keep their remaining delay.
 */
export function shiftClock(ms: number): void {
  vi.setSystemTime(Date.now() + ms);
}

/**
 * Simulate a synchronous loop: run `step(t)` at each of `times` (ms from now,
 * in order), with `Date.now()` moving and no timer firing, since none can
 * while the loop runs. When it ends, the timers that fell due meanwhile run
 * late, all at the moment the loop ended, as on a real runtime; then the
 * clock and the timers go on together. `shiftClock` differs: the timers move
 * with the clock, so none is ever late.
 */
export function busyLoop(times: readonly number[], step: (t: number) => void): void {
  const start = Date.now();
  const length = times.at(-1) ?? 0;
  const now = vi.spyOn(Date, "now");
  try {
    for (const t of times) {
      now.mockReturnValue(start + t);
      step(t);
    }
    now.mockReturnValue(start + length);
    vi.advanceTimersByTime(length);
  } finally {
    now.mockRestore();
  }
}

/** A promise that resolves after `ms` on the fake clock. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Number of timers still scheduled. A pending timer keeps a Node.js process
 * alive, so a finished or cancelled operation must leave none.
 */
export function pendingTimers(): number {
  return vi.getTimerCount();
}

export type PromiseState<T> =
  | { status: "pending" }
  | { status: "fulfilled"; value: T }
  | { status: "rejected"; reason: unknown };

/**
 * Follow a promise without awaiting it. Call `flushPromises()` before reading
 * the state, so the settlement has been delivered. Tracking also handles a
 * rejection, so it is never reported as unhandled.
 */
export function trackPromise<T>(promise: Promise<T>): () => PromiseState<T> {
  let state: PromiseState<T> = { status: "pending" };

  promise.then(
    (value) => {
      state = { status: "fulfilled", value };
    },
    (reason: unknown) => {
      state = { status: "rejected", reason };
    }
  );

  return () => state;
}

/**
 * Let the promise callbacks already queued run, without advancing any timer.
 * Several turns, so a settlement that goes through a short chain of
 * promises is also delivered.
 */
export async function flushPromises(): Promise<void> {
  for (let turn = 0; turn < 10; turn++) {
    await Promise.resolve();
  }
}

/**
 * Let every promise callback already queued run, however long the chain,
 * without running any timer, fake or real. It waits for a real setImmediate,
 * which Node.js runs only once the microtask queue is empty. Unlike
 * flushPromises, it does not depend on how many awaits the code under test
 * goes through.
 */
export function drainMicrotasks(): Promise<void> {
  return new Promise((resolve) => realSetImmediate(() => resolve()));
}

/** What reached the process while `captureProcessErrors` listened. */
export type ProcessErrors = {
  /** Errors thrown where no code could catch them, such as in a timer */
  uncaught: unknown[];
  /** Reasons of promise rejections that nothing handled */
  unhandled: unknown[];
};

/**
 * Run `fn`, let the promise callbacks it queued run, and return the uncaught
 * exceptions and the unhandled rejections that reached the process meanwhile.
 * Node.js reports a rejection as unhandled only once the microtask queue is
 * empty, hence the waits. While this listens, the test runner sees neither,
 * so the test has to check what this returns. Errors that fake timers throw
 * come out of `advanceTime` instead, and never reach the process.
 */
export async function captureProcessErrors(fn: () => unknown): Promise<ProcessErrors> {
  const caught: ProcessErrors = { uncaught: [], unhandled: [] };
  const onUncaught = (error: unknown) => {
    caught.uncaught.push(error);
  };
  const onUnhandled = (reason: unknown) => {
    caught.unhandled.push(reason);
  };
  process.on("uncaughtException", onUncaught);
  process.on("unhandledRejection", onUnhandled);
  try {
    await fn();
    await drainMicrotasks();
    await drainMicrotasks();
  } finally {
    process.off("uncaughtException", onUncaught);
    process.off("unhandledRejection", onUnhandled);
  }
  return caught;
}

/**
 * Run `fn`, let the promise callbacks it queued run, and fail if a promise
 * rejection was left unhandled meanwhile (see `captureProcessErrors`).
 */
export async function expectNoUnhandledRejection(fn: () => unknown): Promise<void> {
  const { unhandled } = await captureProcessErrors(fn);
  expect(unhandled).toEqual([]);
}
