# async

Asynchronous work that can fail, take too long or needs a limit:
[retry](#retry), [timeout](#timeout) and [mapLimit](#maplimit).

Import the functions and types by name from `@thainanluiz/tssuper/async`,
added in 0.2.2, or use the `async` namespace of the package root. `async` is
a valid name for an import or a variable, but `async.retry(...)` is easy to
misread next to the `async` keyword, so these examples import by name.

## Stopping early

Every function accepts an optional `signal`, with the same rules as in
`delay`: see
[Stopping early with a signal](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal).
None of them returns a `cancel` function: stop them with the signal.

Each function also passes a signal of its own to the function you give it,
typed [TaskSignal](#tasksignal). Pass it on to the work you start, as in
`fetch(url, { signal })`, so that the work stops too, not only the wait for
it. What aborts it:

- `retry`: your `signal`, with the same reason.
- `timeout`: the end of the time limit, with the `TimeoutError` the promise
  rejects with, or your `signal`, with the same reason.
- `mapLimit`: the first failure, with its error, or your `signal`, with the
  same reason. The same signal goes to every call.

## Functions

### mapLimit()

> **mapLimit**\<`T`, `R`\>(`props`): `Promise`\<`Awaited`\<`R`\>[]\>

Call `callback` with each item, at most `concurrency` calls at a time, and
get the results in the order of the items.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-t"></a> `T` |
| <a id="type-parameter-r"></a> `R` |

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props` | [`MapLimitProps`](#maplimitprops)\<`T`, `R`\> | The items, the work and the limit, `{ items, callback, concurrency, signal }`. |

#### Returns

`Promise`\<`Awaited`\<`R`\>[]\>

A promise that resolves with the awaited results of `callback`, in
the order of the items, or rejects with the first error or with the
signal's reason.

#### Remarks

**Order.** When `mapLimit` is called, up to `concurrency` calls start right
away, in the order of the items. Each time a call finishes, the next item
starts, one microtask later, even if the call returned a plain value. The
results come in the order of the items, not in the order the calls finish.
A call that returns a thenable finishes when it settles; any other value is
its result as it is.

**The first failure.** A call that throws or rejects makes the promise
reject at once with that error, and no other item starts. The calls already
in progress can't be stopped from outside, but the signal they got aborts
with that error, so work that uses it, such as `fetch(url, { signal })`,
stops too. Their later results are ignored, and their later rejections are
handled, so they don't become unhandled rejections.

**The signal.** `callback` gets a signal, typed [TaskSignal](#tasksignal): the same
object for every call, aborted at the first failure or when the `signal`
option aborts, before the promise rejects. It is not aborted when every call
succeeds.

**Stopping early.** If `signal` aborts, no other item starts, the signal of
the calls aborts with the same reason, and the promise rejects with that
reason, or with an Error named "AbortError" and the message "This operation
was aborted" if the signal has no reason. If the signal is already aborted,
nothing is called and the promise is rejected from the start, even for an
empty array. `mapLimit` returns only the promise, with no `cancel`
function: stop it with the signal.

**Details.**
- An empty array resolves with `[]` without calling anything.
- The results are a new array; `items` is not changed.
- It runs in a loop, not by recursion, so any number of items is fine:
  100,000 items take tens of milliseconds of overhead in Node.js.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed.

#### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
- `items must be an array`: `items` is not an array, for example a typed array, a `Set`, a generator (which is not read) or an object with a `length`.
- `callback must be a function`: `callback` is not a function, for example a promise or missing.
- `concurrency must be a positive integer (at most 9007199254740991)`: `concurrency` is not a number, for example `"2"` or missing.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null` or an `AbortController` (pass `controller.signal` instead).

#### Throws

`RangeError`
- `concurrency must be a positive integer (at most 9007199254740991)`: `concurrency` is `0`, negative, a fraction, `NaN`, `Infinity` or above 9007199254740991.

#### Example

```ts
import { mapLimit } from "@thainanluiz/tssuper/async";

const urls = ["https://example.com/a", "https://example.com/b", "https://example.com/c"];

// At most 2 requests at a time; the first failure aborts the others
const statuses = await mapLimit({
  items: urls,
  concurrency: 2,
  callback: async (url, index, signal) => (await fetch(url, { signal })).status,
});
console.log(statuses); // [200, 200, 200], in the order of urls
```

#### See

 - [examples/async/mapLimit.ts](https://github.com/thainanluiz/TSSuper/blob/main/examples/async/mapLimit.ts)
 - [Choosing between delay and async](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async)

#### Since

0.2.2

***

### retry()

> **retry**\<`R`\>(`fn`, `options?`): `Promise`\<`Awaited`\<`R`\>\>

Call `fn` until it succeeds, up to `attempts` calls in all, waiting `delay`
milliseconds after each failure.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-r-1"></a> `R` |

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `fn` | (`attempt`, `signal`) => `R` | The work to try, called with the number of the call and a signal. It can return a value or a promise. |
| `options?` | [`RetryOptions`](#retryoptions) | The options, `{ attempts, delay, shouldRetry, signal }`. Optional. |

#### Returns

`Promise`\<`Awaited`\<`R`\>\>

A promise that resolves with the result of the first call that
succeeds, or rejects with the error of the last call, or with the signal's
reason.

#### Remarks

**Calls.** The first call happens right away, during the call to `retry`.
`fn` gets the number of the call, from 1, and a signal (see below). A throw
or a rejected promise counts as a failed call; any other result, including
`undefined` or a value that is not a thenable, is a success. A thenable is
followed once, even if it calls back more than once, and a `then` that
throws counts as a failure.

**After a failure.** If calls are left and `shouldRetry` doesn't return
`false`, `retry` waits `delay` milliseconds and calls `fn` again. When the
calls run out, or `shouldRetry` returns `false`, the promise rejects with the
error of the last call, as it came, not wrapped. `shouldRetry` is not called
after the last call. If `shouldRetry` or the `delay` function throws, the
promise rejects with that error.

**Waits.** `delay` is a number of milliseconds, or a function that gets the
call that failed and its error ([RetryContext](#retrycontext)) and returns one. `0`
retries on the next turn of the event loop. `retry` adds no backoff or jitter
of its own: the `delay` function is where they go, as in the second example.
A value the `delay` function returns is checked when it returns: anything
other than a number from 0 to 2147483647 rejects the promise with a
`TypeError` or a `RangeError` (`delay must return a number from 0 to
2147483647`), without another call.

**The signal.** `fn` gets a signal of its own, typed [TaskSignal](#tasksignal): the
same object on every call, always given, even without the `signal` option.
Pass it on to the work, as in `fetch(url, { signal })`. It aborts only when
the `signal` option aborts, with the same reason, before the promise
rejects; it is not aborted when `retry` ends any other way.

**Stopping early.** If `signal` aborts during a call or a wait, the wait is
cleared and the promise rejects right away with the signal's reason, or with
an Error named "AbortError" and the message "This operation was aborted" if
the signal has no reason; the result of the call in progress is then
ignored. If the signal is already aborted, `fn` is never called and the
promise is rejected from the start. `retry` returns only the promise, with
no `cancel` function: stop it with the signal.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed.

#### Throws

`TypeError`
- `fn must be a function`: `fn` is not a function, for example a promise, or missing.
- `options must be an object if defined`: `options` is defined but is `null`, a primitive, an array or a function.
- `attempts must be a positive integer (at most 9007199254740991)`: `attempts` is defined but is not a number, for example `"3"` or `null`.
- `delay must be a number from 0 to 2147483647 or a function`: `delay` is defined but is neither a number nor a function, for example `"100"` or `null`.
- `shouldRetry must be a function if defined`: `shouldRetry` is defined but is not a function.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null` or an `AbortController` (pass `controller.signal` instead).

#### Throws

`RangeError`
- `attempts must be a positive integer (at most 9007199254740991)`: `attempts` is `0`, negative, a fraction, `NaN`, `Infinity` or above 9007199254740991.
- `delay must be a number from 0 to 2147483647 or a function`: `delay` is negative, `NaN`, `Infinity` or above 2147483647.

#### Examples

```ts
import { retry } from "@thainanluiz/tssuper/async";

// Up to 3 calls, half a second apart; fetch stops if the signal aborts
const response = await retry((attempt, signal) => fetch("https://example.com", { signal }), {
  attempts: 3,
  delay: 500,
});
console.log(response.ok); // true
```

Exponential backoff with full jitter: a random wait of up to 100, 200, 400…
milliseconds, never more than 5 seconds.

```ts
import { retry } from "@thainanluiz/tssuper/async";

const response = await retry((attempt, signal) => fetch("https://example.com", { signal }), {
  attempts: 5,
  delay: ({ attempt }) => Math.random() * Math.min(100 * 2 ** attempt, 5000),
});
console.log(response.status); // 200
```

#### See

 - [examples/async/retry.ts](https://github.com/thainanluiz/TSSuper/blob/main/examples/async/retry.ts)
 - [Choosing between delay and async](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async)

#### Since

0.2.2

***

### timeout()

> **timeout**\<`R`\>(`props`): `Promise`\<`Awaited`\<`R`\>\>

Run `task` with a time limit: the promise rejects with a `TimeoutError` if
the task hasn't settled after `ms` milliseconds.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-r-2"></a> `R` |

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props` | [`TimeoutProps`](#timeoutprops)\<`R`\> | The task and its time limit, `{ task, ms, signal }`. |

#### Returns

`Promise`\<`Awaited`\<`R`\>\>

A promise that resolves with the awaited result of `task`, or
rejects with its error, with the `TimeoutError`, or with the signal's
reason.

#### Remarks

**The task.** `task` is called right away, during the call to `timeout`,
with a signal of its own, typed [TaskSignal](#tasksignal). Pass it on to the work,
as in `fetch(url, { signal })`: when the time runs out, that signal aborts,
so the work stops too, not only the wait for it. A throw counts as a
rejection. `task` must be a function: a promise you already have can be
passed as `() => promise`, but `timeout` can't stop it, so the work goes on
and only the wait for it stops.

**The time limit.** It counts from the call to `timeout`: the timer starts
before `task` is called. The first outcome wins.
- If the task settles first, the promise resolves or rejects with its result
  or error, the timer is cleared, and the signal of the task is not aborted.
- If the time runs out first, the signal of the task aborts and then the
  promise rejects, both with the same new `Error`, named `"TimeoutError"`,
  with the message `This operation timed out after <ms> ms`. Test it with
  `error.name === "TimeoutError"`, which also matches the error of
  `AbortSignal.timeout()`.
- A task that schedules a timer of its own with the same `ms` loses: the
  timer of `timeout` was started first.
- A result that comes later is ignored, and a later rejection is handled,
  so it doesn't become an unhandled rejection.

**Stopping early.** If `signal` aborts first, the signal of the task aborts
with the same reason, the timer is cleared and the promise rejects with that
reason, or with an Error named "AbortError" and the message "This operation
was aborted" if the signal has no reason. If the signal is already aborted,
`task` is never called and the promise is rejected from the start. However
`timeout` ends, its abort listener is removed.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed.

#### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
- `task must be a function`: `task` is not a function, for example a promise, `null` or missing.
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"1000"`, `null` or missing.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null` or an `AbortController` (pass `controller.signal` instead).

#### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.

#### Examples

```ts
import { timeout } from "@thainanluiz/tssuper/async";

// fetch gets the signal, so the request stops when the 5 seconds run out
try {
  const response = await timeout({ task: (signal) => fetch("https://example.com", { signal }), ms: 5000 });
  console.log(response.ok); // true
} catch (error) {
  console.log((error as Error).name); // TimeoutError, if it took too long
}
```

With [retry](#retry), each attempt gets its own time limit:

```ts
import { retry, timeout } from "@thainanluiz/tssuper/async";

const url = "https://example.com/data.json";

// Up to 3 requests, each with 5 seconds to answer, 1 second apart
const response = await retry(() => timeout({ task: (signal) => fetch(url, { signal }), ms: 5000 }), {
  attempts: 3,
  delay: 1000,
});
console.log(response.ok); // true
```

#### See

 - [examples/async/timeout.ts](https://github.com/thainanluiz/TSSuper/blob/main/examples/async/timeout.ts)
 - [Choosing between delay and async](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async)

#### Since

0.2.2

## Type Aliases

### MapLimitProps

> **MapLimitProps**\<`T`, `R`\> = `object`

The props of [mapLimit](#maplimit). `T` is the type of the items, and `R` what
`callback` returns: a value or a promise, whose awaited value goes into the
results.

#### Since

0.2.2

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-t-1"></a> `T` |
| <a id="type-parameter-r-3"></a> `R` |

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-items"></a> `items` | readonly `T`[] | The items to map, an array. Typed arrays, sets and other iterables are not accepted: spread them into an array first, as in `[...set]`. Its `length` is read once, when `mapLimit` is called, and each item when its call starts; a hole of a sparse array is passed as `undefined`. **Since** 0.2.2 |
| <a id="property-callback"></a> `callback` | (`item`, `index`, `signal`) => `R` | Called with each item, its index and a signal, at most `concurrency` at a time. The signal is the same for every call: it aborts at the first failure (with that error) or when `signal` aborts (with its reason). It can return a value or a promise. **Since** 0.2.2 |
| <a id="property-concurrency"></a> `concurrency` | `number` | The most calls in progress at a time, a positive integer up to 9007199254740991. There is no "no limit" value: pass `items.length`. **Since** 0.2.2 |
| <a id="property-signal"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts, no other call starts, the signal given to `callback` aborts with the same reason, and the promise rejects with it. `undefined` is the same as omitting it. **Since** 0.2.2 |

***

### RetryContext

> **RetryContext** = `object`

What the `delay` function of [RetryOptions](#retryoptions) gets: the call that just
failed and its error.

#### Since

0.2.2

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-attempt"></a> `attempt` | `number` | The number of the call that just failed, from 1. **Since** 0.2.2 |
| <a id="property-error"></a> `error` | `unknown` | The error it failed with, as it was thrown or rejected. **Since** 0.2.2 |

***

### RetryOptions

> **RetryOptions** = `object`

The options of [retry](#retry).

#### Since

0.2.2

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-attempts"></a> `attempts?` | `number` | The number of calls in all, a positive integer up to 9007199254740991: `attempts: 1` calls `fn` once, without retrying. Defaults to `3` when omitted or `undefined`. **Since** 0.2.2 |
| <a id="property-delay"></a> `delay?` | `number` \| ((`context`) => `number`) | The wait before each new call, in milliseconds: a number from 0 to 2147483647 (fractions are allowed), or a function that gets the [RetryContext](#retrycontext) of the call that failed and returns one. `0` retries on the next turn of the event loop. Defaults to `0` when omitted or `undefined`. **Since** 0.2.2 |
| <a id="property-shouldretry"></a> `shouldRetry?` | (`error`, `attempt`) => `boolean` | Called with the error and the number of the call that failed, when calls are left, to decide whether to retry: `false` rejects the promise with that error at once, and any other value retries. Defaults to retrying on every error. **Since** 0.2.2 |
| <a id="property-signal-1"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts, the wait or the call in progress is abandoned, the signal given to `fn` aborts with the same reason, and the promise rejects with it. `undefined` is the same as omitting it. **Since** 0.2.2 |

***

### TaskSignal

> **TaskSignal** = *typeof* `globalThis` *extends* `object` ? `S` : [`AbortSignalLike`](#abortsignallike)

The type of the signal that the functions of `async` give to the work they
start, such as the `fn` of [retry](#retry): the global `AbortSignal` when your
typings declare one (the DOM or the Node.js typings), so it can be passed to
`fetch` as it is, and [AbortSignalLike](#abortsignallike) otherwise.

#### Remarks

At run time it is always a real `AbortSignal`, from an `AbortController` that
the function creates for each call. Pass it on to the work you start, so that
the work stops too, not only the wait for it.

#### Example

```ts
import { retry, type TaskSignal } from "@thainanluiz/tssuper/async";

// With the DOM or the Node.js typings, TaskSignal is AbortSignal
function load(attempt: number, signal: TaskSignal) {
  return fetch(`https://example.com/page/${attempt}`, { signal });
}

const response = await retry(load);
console.log(response.ok); // true
```

#### Since

0.2.2

***

### TimeoutProps

> **TimeoutProps**\<`R`\> = `object`

The props of [timeout](#timeout). `R` is what `task` returns: a value or a
promise, whose awaited value the promise of `timeout` resolves with.

#### Since

0.2.2

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-r-4"></a> `R` |

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-task"></a> `task` | (`signal`) => `R` | The work to limit, called right away with a signal that aborts when the time runs out (with the timeout error) or when `signal` aborts (with its reason). It can return a value or a promise. A promise you already have can be passed as `() => promise`, but then only the wait for it stops. **Since** 0.2.2 |
| <a id="property-ms"></a> `ms` | `number` | The time limit in milliseconds, counted from the call to `timeout`: a positive number up to 2147483647, as in `delay`. **Since** 0.2.2 |
| <a id="property-signal-2"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts, the signal given to `task` aborts with the same reason and the promise rejects with it. `undefined` is the same as omitting it. **Since** 0.2.2 |

## Interfaces

### AbortSignalLike

The part of the standard `AbortSignal` that TSSuper uses. The `AbortSignal`
of browsers, Node.js, Deno and Bun fits it, however it was made
(`controller.signal`, `AbortSignal.timeout()`, `AbortSignal.any()`), so you
can pass it as it is. A polyfill or a test double with these members fits it
too, and `reason` is optional for signals that don't have one.

#### Remarks

TSSuper declares this type instead of using the global `AbortSignal`, so its
type declarations compile without the DOM or the Node.js typings. Use it to
name a signal in your own code, for example to pass on an optional one. It
is the same type as `delay.AbortSignalLike`.

#### Example

```ts
import { retry, type AbortSignalLike } from "@thainanluiz/tssuper/async";

async function loadText(url: string, signal?: AbortSignalLike): Promise<string> {
  // `signal` is typed `AbortSignalLike | undefined`, so this compiles
  // even with exactOptionalPropertyTypes
  const response = await retry((attempt, taskSignal) => fetch(url, { signal: taskSignal }), { signal });
  return response.text();
}
```

#### Since

0.2.2

#### Methods

##### addEventListener()

> **addEventListener**(`type`, `listener`): `void`

Called with `"abort"` when the work starts, to be notified of an abort.

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `type` | `"abort"` |
| `listener` | () => `void` |

###### Returns

`void`

##### removeEventListener()

> **removeEventListener**(`type`, `listener`): `void`

Called with `"abort"` and the same listener when the work ends, however it ends.

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `type` | `"abort"` |
| `listener` | () => `void` |

###### Returns

`void`

#### Properties

| Property | Modifier | Type | Description |
| ------ | ------ | ------ | ------ |
| <a id="property-aborted"></a> `aborted` | `readonly` | `boolean` | `true` once the signal has been aborted. |
| <a id="property-reason"></a> `reason?` | `readonly` | `unknown` | The value the signal was aborted with, which becomes the rejection reason of the promise. Old runtimes and some polyfills leave it `undefined`. |
