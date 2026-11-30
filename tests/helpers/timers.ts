/**
 * Fake timer helpers. Every timer call to the test runner lives here, so the
 * tests do not depend on one runner's timer API.
 */
import { afterEach, beforeEach, expect, type MockInstance, vi } from "vitest";

let timeoutSpy: MockInstance | undefined;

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
    // The spy wraps the fake setTimeout, so it has to go before the real
    // timers come back; restored later, it would put the fake one back
    timeoutSpy?.mockRestore();
    timeoutSpy = undefined;
    vi.clearAllTimers();
    vi.useRealTimers();
  });
}

/**
 * Record the delay passed to every `setTimeout` call from now on, until the
 * end of the test (the timers still run on the fake clock). The fake clock
 * runs a negative delay as 0, so this is how a test sees the delay asked for.
 * Use only inside `useFakeTimers()`.
 */
export function recordTimeoutDelays(): () => unknown[] {
  const spy = vi.spyOn(globalThis, "setTimeout");
  timeoutSpy = spy;
  return () => spy.mock.calls.map((call) => call[1]);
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

/**
 * Run `fn`, let the promise callbacks it queued run, and fail if a promise
 * rejection was left unhandled meanwhile. Node.js reports a rejection as
 * unhandled only once the microtask queue is empty, hence the waits. While
 * this listens, the test runner does not see those rejections, so the check
 * fails the test itself.
 */
export async function expectNoUnhandledRejection(fn: () => unknown): Promise<void> {
  const unhandled: unknown[] = [];
  const listener = (reason: unknown) => {
    unhandled.push(reason);
  };
  process.on("unhandledRejection", listener);
  try {
    await fn();
    await drainMicrotasks();
    await drainMicrotasks();
  } finally {
    process.off("unhandledRejection", listener);
  }
  expect(unhandled).toEqual([]);
}
