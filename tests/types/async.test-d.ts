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
