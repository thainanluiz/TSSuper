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

// The props of mapLimit: the items are read-only, the callback gets the item,
// its index and the signal
export type MapLimitPropsShape = Expect<
  Equal<
    async.MapLimitProps<string, number>,
    {
      items: readonly string[];
      callback: (item: string, index: number, signal: async.TaskSignal) => number;
      concurrency: number;
      signal?: async.AbortSignalLike | undefined;
    }
  >
>;

declare const words: string[];
declare const readonlyWords: readonly string[];

// Never called: it only makes the compiler infer each result
export function mapLimitCalls() {
  return {
    lengths: async.mapLimit({ items: words, callback: (word) => word.length, concurrency: 2 }),
    fromReadonly: async.mapLimit({ items: readonlyWords, callback: async (word) => word.toUpperCase(), concurrency: 2 }),
    fromTuple: async.mapLimit({ items: [1, "two"] as const, callback: (item) => item, concurrency: 2 }),
    thenables: async.mapLimit({ items: words, callback: () => thenable, concurrency: 2 }),
    either: async.mapLimit({ items: words, callback: (_word, index) => (index > 0 ? "late" : Promise.resolve(2)), concurrency: 2 }),
    fetched: async.mapLimit({
      items: ["https://example.com"],
      callback: (url, _index, signal) => fetch(url, { signal }),
      concurrency: 4,
      signal: controller.signal,
    }),
  };
}

type MapLimitResults = ReturnType<typeof mapLimitCalls>;

// The result is an array of the awaited values of the callback
export type MapLimitResultTypes = [
  Expect<Equal<MapLimitResults["lengths"], Promise<number[]>>>,
  Expect<Equal<MapLimitResults["fromReadonly"], Promise<string[]>>>,
  // A tuple's element types make the union of the items
  Expect<Equal<MapLimitResults["fromTuple"], Promise<(1 | "two")[]>>>,
  Expect<Equal<MapLimitResults["thenables"], Promise<boolean[]>>>,
  Expect<Equal<MapLimitResults["either"], Promise<("late" | number)[]>>>,
  Expect<Equal<MapLimitResults["fetched"], Promise<Response[]>>>,
];

// The callback gets the item type, the index and the runtime's AbortSignal
export function mapLimitParameters() {
  return async.mapLimit({
    items: [1n, 2n],
    callback: (item, index, signal) => {
      const checks: [
        Expect<Equal<typeof item, bigint>>,
        Expect<Equal<typeof index, number>>,
        Expect<Equal<typeof signal, AbortSignal>>,
      ] = [true, true, true];
      return checks;
    },
    concurrency: 1,
  });
}

export function mapLimitMistakes() {
  // @ts-expect-error props are required
  async.mapLimit();
  // @ts-expect-error the items, the callback and the limit go in props
  async.mapLimit([1, 2], (item: number) => item, 2);
  // @ts-expect-error only arrays: spread a Set first
  async.mapLimit({ items: new Set([1]), callback: (item: number) => item, concurrency: 1 });
  // @ts-expect-error the callback gets the item type
  async.mapLimit({ items: [1, 2], callback: (item: string) => item, concurrency: 1 });
  // @ts-expect-error concurrency is required
  async.mapLimit({ items: [1], callback: (item: number) => item });
  // @ts-expect-error concurrency must be a number
  async.mapLimit({ items: [1], callback: (item: number) => item, concurrency: "2" });
}

// The props of debounce and throttle: A is the arguments, as a tuple, and T
// the type of `this`. throttle has no maxWait
export type DebouncePropsShape = Expect<
  Equal<
    async.DebounceProps<[query: string], { id: number }>,
    {
      callback: (this: { id: number }, ...args: [query: string]) => unknown;
      ms: number;
      leading?: boolean | undefined;
      trailing?: boolean | undefined;
      maxWait?: number | undefined;
      signal?: async.AbortSignalLike | undefined;
    }
  >
>;

export type ThrottlePropsShape = Expect<
  Equal<
    async.ThrottleProps<[x: number, y: number]>,
    {
      callback: (this: unknown, ...args: [x: number, y: number]) => unknown;
      ms: number;
      leading?: boolean | undefined;
      trailing?: boolean | undefined;
      signal?: async.AbortSignalLike | undefined;
    }
  >
>;

// The returned function takes the arguments and the this of the callback,
// and returns nothing; only pending() returns a value
export type DebouncedFunctionShape = Expect<
  Equal<
    async.DebouncedFunction<[query: string], { id: number }>,
    {
      (this: { id: number }, ...args: [query: string]): void;
      cancel(): void;
      flush(): void;
      pending(): boolean;
    }
  >
>;

// The two returned types have the same shape, so one can stand for the other
export type SameLimitedShape = [
  Expect<Equal<async.DebouncedFunction<[query: string], { id: number }>, async.ThrottledFunction<[query: string], { id: number }>>>,
  Expect<Equal<async.DebouncedFunction<[]>, async.ThrottledFunction<[]>>>,
  Expect<Equal<async.DebouncedFunction<number[], Window>, async.ThrottledFunction<number[], Window>>>,
];

// The defaults: no arguments known, and `this` unknown
export type LimitedDefaults = [
  Expect<Equal<async.DebouncedFunction<[]>, async.DebouncedFunction<[], unknown>>>,
  Expect<Equal<async.ThrottleProps<[]>, async.ThrottleProps<[], unknown>>>,
];

const counter = { id: 1 };

// Never called: it only makes the compiler infer each result
export function limitCalls() {
  return {
    typed: async.debounce({ callback: (query: string) => query.length, ms: 300 }),
    optional: async.throttle({ callback: (x: number, y?: number) => x + (y ?? 0), ms: 100 }),
    rest: async.debounce({ callback: (...values: number[]) => values.length, ms: 100 }),
    method: async.debounce({
      callback(this: { id: number }, step: number) {
        return this.id + step;
      },
      ms: 100,
    }),
    untyped: async.throttle({ callback: (value) => value, ms: 100 }),
    none: async.debounce({ callback: () => {}, ms: 100, leading: true, trailing: undefined, maxWait: 500 }),
    asyncCallback: async.throttle({ callback: async (url: string) => url, ms: 100, signal: controller.signal }),
  };
}

type LimitResults = ReturnType<typeof limitCalls>;

// The arguments are inferred from the callback, and the result never from
// what it returns
export type LimitResultTypes = [
  Expect<Equal<LimitResults["typed"], async.DebouncedFunction<[query: string]>>>,
  Expect<Equal<LimitResults["optional"], async.ThrottledFunction<[x: number, y?: number]>>>,
  Expect<Equal<LimitResults["rest"], async.DebouncedFunction<number[]>>>,
  Expect<Equal<LimitResults["method"], async.DebouncedFunction<[step: number], { id: number }>>>,
  // A callback without annotations takes one unknown argument
  Expect<Equal<LimitResults["untyped"], async.ThrottledFunction<[value: unknown]>>>,
  Expect<Equal<LimitResults["none"], async.DebouncedFunction<[]>>>,
  Expect<Equal<LimitResults["asyncCallback"], async.ThrottledFunction<[url: string]>>>,
  Expect<Equal<ReturnType<LimitResults["typed"]>, void>>,
  Expect<Equal<ReturnType<LimitResults["typed"]["pending"]>, boolean>>,
];

// The DOM's addEventListener takes the returned function, `this` included
export function limitListeners(input: HTMLInputElement) {
  input.addEventListener("input", async.debounce({ callback: (event: Event) => event.type, ms: 300 }));
  input.addEventListener(
    "input",
    async.throttle({
      callback: function (this: HTMLInputElement, event: Event) {
        return this.value + event.type;
      },
      ms: 100,
    })
  );
}

export function limitMistakes() {
  const search = async.debounce({ callback: (query: string) => query.length, ms: 300 });
  // @ts-expect-error the callback takes a string
  search(1);
  // @ts-expect-error the callback takes one argument
  search("a", "b");
  const step = async.debounce({
    callback(this: { id: number }, by: number) {
      return this.id + by;
    },
    ms: 100,
  });
  const withMethod = { id: 1, step };
  withMethod.step(1);
  step.call(counter, 1);
  const detached = withMethod.step;
  // @ts-expect-error a method taken off its object has no this
  detached(1);
  const untyped = async.throttle({ callback: (value) => value, ms: 100 });
  untyped("anything");
  // @ts-expect-error a callback without annotations takes one argument
  untyped(1, 2);
  // @ts-expect-error props are required
  async.debounce();
  // @ts-expect-error the callback and ms go in props
  async.throttle((value: number) => value, 100);
  // @ts-expect-error ms is required
  async.debounce({ callback: () => {} });
  // @ts-expect-error callback is required
  async.throttle({ ms: 100 });
  // @ts-expect-error throttle has no maxWait
  async.throttle({ callback: () => {}, ms: 100, maxWait: 200 });
  // @ts-expect-error leading must be a boolean
  async.debounce({ callback: () => {}, ms: 100, leading: 1 });
  // @ts-expect-error maxWait must be a number
  async.debounce({ callback: () => {}, ms: 100, maxWait: "500" });
  // @ts-expect-error the controller is not a signal
  async.throttle({ callback: () => {}, ms: 100, signal: controller });
}
