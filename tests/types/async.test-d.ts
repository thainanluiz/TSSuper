/**
 * Type tests of the async module. They are checked by `npm run typecheck`
 * (with the DOM and the Node.js typings), not run by the test runner: a
 * failing assertion is a compile error. environments.test.ts checks the
 * signal of fn with the DOM only, with Node.js only and without either.
 */
import { async, delay } from "../helpers/subject";
import type { Equal, Expect } from "../helpers/types";

// Each module declares its own AbortSignalLike, so the built typings stay
// valid; the two must never drift apart
export type SameSignalLike = Expect<Equal<delay.AbortSignalLike, async.AbortSignalLike>>;

// With the DOM or the Node.js typings, the signal given to fn is the
// runtime's AbortSignal, so it goes to fetch as it is
export type TaskSignalIsAbortSignal = Expect<Equal<async.TaskSignal, AbortSignal>>;

export type RetryContextShape = Expect<Equal<async.RetryContext, { attempt: number; error: unknown }>>;

export type RetryOptionsShape = Expect<
  Equal<
    async.RetryOptions,
    {
      attempts?: number | undefined;
      delay?: number | ((context: async.RetryContext) => number) | undefined;
      shouldRetry?: ((error: unknown, attempt: number) => boolean) | undefined;
      signal?: async.AbortSignalLike | undefined;
    }
  >
>;

declare const thenable: PromiseLike<boolean>;
declare const controller: AbortController;

// Never called: it only makes the compiler infer each result
export function retryCalls() {
  return {
    value: async.retry(() => 1),
    asyncFunction: async.retry(async () => "text"),
    thenable: async.retry(() => thenable),
    nestedPromise: async.retry(async () => Promise.resolve(1n)),
    either: async.retry((attempt) => (attempt > 1 ? "late" : Promise.resolve(2))),
    withOptions: async.retry(() => true, {
      attempts: 5,
      delay: ({ attempt }) => Math.random() * Math.min(100 * 2 ** attempt, 5000),
      shouldRetry: (_error, attempt) => attempt < 3,
      signal: controller.signal,
    }),
  };
}

type Calls = ReturnType<typeof retryCalls>;

// The result is the awaited value of fn
export type RetryResults = [
  Expect<Equal<Calls["value"], Promise<number>>>,
  Expect<Equal<Calls["asyncFunction"], Promise<string>>>,
  Expect<Equal<Calls["thenable"], Promise<boolean>>>,
  Expect<Equal<Calls["nestedPromise"], Promise<bigint>>>,
  // A value or a promise of another type gives the union (the literal stays)
  Expect<Equal<Calls["either"], Promise<"late" | number>>>,
  Expect<Equal<Calls["withOptions"], Promise<boolean>>>,
];

// fn gets the attempt and the signal; the delay function gets the context
export function retryParameters() {
  return async.retry(
    (attempt, signal) => {
      const checks: [Expect<Equal<typeof attempt, number>>, Expect<Equal<typeof signal, AbortSignal>>] = [true, true];
      return fetch("https://example.com", { signal }).then(() => checks);
    },
    {
      delay: (context) => {
        const check: Expect<Equal<typeof context, async.RetryContext>> = true;
        return check ? 0 : 1;
      },
      shouldRetry: (error, attempt) => {
        const checks: [Expect<Equal<typeof error, unknown>>, Expect<Equal<typeof attempt, number>>] = [true, true];
        return checks.length > 0;
      },
    }
  );
}

export function retryMistakes() {
  // @ts-expect-error fn is required
  async.retry();
  // @ts-expect-error fn must be a function, not a promise
  async.retry(Promise.resolve(1));
  // @ts-expect-error attempts must be a number
  async.retry(() => 1, { attempts: "3" });
  // @ts-expect-error the delay function must return a number
  async.retry(() => 1, { delay: () => "100" });
  // @ts-expect-error the error given to shouldRetry is unknown, not a string
  async.retry(() => 1, { shouldRetry: (error: string) => error === "x" });
  // @ts-expect-error options must be an object
  async.retry(() => 1, null);
  // @ts-expect-error there is no retries option: attempts counts every call
  async.retry(() => 1, { retries: 3 });
}

// The props of timeout: the task and ms are required
export type TimeoutPropsShape = Expect<
  Equal<
    async.TimeoutProps<string>,
    {
      task: (signal: async.TaskSignal) => string;
      ms: number;
      signal?: async.AbortSignalLike | undefined;
    }
  >
>;

// Never called: it only makes the compiler infer each result
export function timeoutCalls() {
  return {
    value: async.timeout({ task: () => 1, ms: 100 }),
    asyncFunction: async.timeout({ task: async () => "text", ms: 100 }),
    thenable: async.timeout({ task: () => thenable, ms: 100 }),
    either: async.timeout({ task: () => (Math.random() > 0.5 ? "late" : Promise.resolve(2)), ms: 100 }),
    fetched: async.timeout({ task: (signal) => fetch("https://example.com", { signal }), ms: 5000 }),
    withSignal: async.timeout({ task: () => true, ms: 100, signal: controller.signal }),
    // A promise made elsewhere goes in a function
    ready: async.timeout({ task: () => Promise.resolve(1n), ms: 100 }),
  };
}

type TimeoutResults = ReturnType<typeof timeoutCalls>;

// The result is the awaited value of the task
export type TimeoutResultTypes = [
  Expect<Equal<TimeoutResults["value"], Promise<number>>>,
  Expect<Equal<TimeoutResults["asyncFunction"], Promise<string>>>,
  Expect<Equal<TimeoutResults["thenable"], Promise<boolean>>>,
  Expect<Equal<TimeoutResults["either"], Promise<"late" | number>>>,
  Expect<Equal<TimeoutResults["fetched"], Promise<Response>>>,
  Expect<Equal<TimeoutResults["withSignal"], Promise<boolean>>>,
  Expect<Equal<TimeoutResults["ready"], Promise<bigint>>>,
];

// The task gets the runtime's AbortSignal (this project has the DOM and the
// Node.js typings)
export function timeoutParameters() {
  return async.timeout({
    task: (signal) => {
      const check: Expect<Equal<typeof signal, AbortSignal>> = true;
      return check;
    },
    ms: 100,
  });
}

export function timeoutMistakes() {
  // @ts-expect-error props are required
  async.timeout();
  // @ts-expect-error the task and ms go in props
  async.timeout(() => 1, 100);
  // @ts-expect-error task must be a function: wrap a promise as () => promise
  async.timeout({ task: Promise.resolve(1), ms: 100 });
  // @ts-expect-error task is required
  async.timeout({ ms: 100 });
  // @ts-expect-error ms is required
  async.timeout({ task: () => 1 });
  // @ts-expect-error ms must be a number
  async.timeout({ task: () => 1, ms: "100" });
  // @ts-expect-error the task gets a signal, not a number
  async.timeout({ task: (attempt: number) => attempt, ms: 100 });
}
