import { getEventListeners } from "node:events";
import { expect } from "vitest";
import type { PromiseState } from "./timers";

export const SIGNAL_ERROR = "signal must be an AbortSignal if defined";

/**
 * A minimal abort signal, like a polyfill: a plain object with `aborted`,
 * `reason` and the two listener methods, without the AbortSignal or
 * EventTarget classes. `abort()` calls the listeners synchronously and
 * without an event argument, so code that reads the reason from the event
 * instead of the signal fails.
 */
export type FakeSignal = {
  aborted: boolean;
  reason?: unknown;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
  /** Without an argument, `reason` stays undefined, like on an old runtime */
  abort(...reason: [] | [unknown]): void;
  /** Listeners registered now */
  listeners(): number;
  /** Calls to addEventListener so far */
  added(): number;
};

export function fakeSignal(): FakeSignal {
  const registered: Array<() => void> = [];
  let added = 0;

  const signal: FakeSignal = {
    aborted: false,
    addEventListener(type, listener) {
      added++;
      if (type !== "abort") throw new Error(`unexpected event type "${type}"`);
      registered.push(listener);
    },
    removeEventListener(type, listener) {
      const index = registered.indexOf(listener);
      if (type === "abort" && index !== -1) registered.splice(index, 1);
    },
    abort(...reason) {
      if (signal.aborted) return;
      signal.aborted = true;
      if (reason.length > 0) signal.reason = reason[0];
      for (const listener of [...registered]) listener();
    },
    listeners: () => registered.length,
    added: () => added,
  };

  return signal;
}

/** A signal under test, with a way to abort it and count its listeners */
export type TestSignal = {
  signal: AbortSignal | FakeSignal;
  abort(reason: unknown): void;
  listeners(): number;
};

/**
 * The two kinds of signal every abort test runs with: a real AbortController
 * (its listeners counted by Node.js itself) and the structural fake.
 */
export const SIGNAL_KINDS: ReadonlyArray<readonly [label: string, create: () => TestSignal]> = [
  [
    "an AbortController's signal",
    () => {
      const controller = new AbortController();
      return {
        signal: controller.signal,
        abort: (reason) => controller.abort(reason),
        listeners: () => getEventListeners(controller.signal, "abort").length,
      };
    },
  ],
  [
    "a structural signal",
    () => {
      const signal = fakeSignal();
      return { signal, abort: (reason) => signal.abort(reason), listeners: signal.listeners };
    },
  ],
];

/** Abort reasons that are passed through as they are, falsy ones included */
export const REASONS: ReadonlyArray<readonly [label: string, reason: unknown]> = [
  ["an Error", new Error("stopped")],
  ["a string", "stopped"],
  ["null", null],
  ["0", 0],
  ["an empty string", ""],
  ["an object", { code: 42 }],
];

/**
 * Values that are not an abort signal. The controller itself is the usual
 * mistake (passing it instead of `controller.signal`), and an EventTarget has
 * the listener methods but no `aborted`.
 */
export const NOT_SIGNALS: ReadonlyArray<readonly [label: string, value: unknown]> = [
  ["null", null],
  ["a string", "signal"],
  ["a number", 0],
  ["a boolean", false],
  ["a function", () => {}],
  ["an empty object", {}],
  ["an AbortController", new AbortController()],
  ["an EventTarget", new EventTarget()],
  ["an object whose aborted is not a boolean", { aborted: "false", addEventListener() {}, removeEventListener() {} }],
  ["an object without addEventListener", { aborted: false, removeEventListener() {} }],
  ["an object without removeEventListener", { aborted: false, addEventListener() {} }],
];

/**
 * The reason of a tracked promise that rejected; fails the test if it did
 * not. Compare it with `toBe`: `toEqual` sees two errors with the same
 * message as equal.
 */
export function rejectionOf(state: PromiseState<unknown>): unknown {
  if (state.status !== "rejected") {
    throw new Error(`expected the promise to be rejected, but it is ${state.status}`);
  }
  return state.reason;
}

/**
 * Assert that `reason` is the error used when the signal has no reason: an
 * Error (exactly, not a subclass) named "AbortError".
 */
export function expectAbortError(reason: unknown): void {
  const error = reason as { constructor?: unknown; name?: unknown; message?: unknown } | null;
  expect({
    type: error?.constructor,
    name: error?.name,
    message: error?.message,
  }).toEqual({ type: Error, name: "AbortError", message: "This operation was aborted" });
}
