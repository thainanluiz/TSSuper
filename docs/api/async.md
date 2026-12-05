# async

Asynchronous work that can fail, take too long or needs a limit:
[retry](#retry), [timeout](#timeout), [debounce](#debounce), [throttle](#throttle) and
[mapLimit](#maplimit).

Import the functions and types by name from `@thainanluiz/tssuper/async`,
added in 0.2.2, or use the `async` namespace of the package root. `async` is
a valid name for an import or a variable, but `async.retry(...)` is easy to
misread next to the `async` keyword, so these examples import by name.

## Stopping early

Every function accepts an optional `signal`: see
[Stopping early with a signal](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal).
`retry`, `timeout` and `mapLimit` return a promise and follow the same rules
as `delay`. None of them returns a `cancel` function: stop them with the
signal.

`debounce` and `throttle` return a function instead, with `cancel()`,
`flush()` and `pending()`. Aborting the signal drops the waiting call and
turns the function off for good.

`retry`, `timeout` and `mapLimit` also pass a signal of their own to the
function you give them, typed [TaskSignal](#tasksignal). Pass it on to the work you
start, as in `fetch(url, { signal })`, so that the work stops too, not only
the wait for it. What aborts it:

- `retry`: your `signal`, with the same reason.
- `timeout`: the end of the time limit, with the `TimeoutError` the promise
  rejects with, or your `signal`, with the same reason.
- `mapLimit`: the first failure, with its error, or your `signal`, with the
  same reason. The same signal goes to every call.

`debounce` and `throttle` pass `callback` only the `this` and the arguments
of a call.

## The name of the function you pass

The name says how the function is used. `retry(fn, options?)` takes it as
its first argument, as the functions that take their only required value
directly do, so its name, `fn`, shows only in the error message
`fn must be a function`. `timeout` runs it once, as the one piece of work
it waits for, so the prop is `task`. `mapLimit`, `debounce` and `throttle`,
like `fixedRepeater` in `delay`, call it many times, once per item or per
call, so the prop is `callback`.

## Functions

### debounce()

> **debounce**\<`A`, `T`\>(`props`): [`DebouncedFunction`](#debouncedfunction)\<`A`, `T`\>

Make a function that runs `callback` once the calls stop for `ms`
milliseconds, with the `this` and the arguments of the last call.

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-a"></a> `A` *extends* `unknown`[] | The types of the arguments of `callback`, as a tuple. The returned function takes the same. |
| <a id="type-parameter-t"></a> `T` | The type of the `this` of `callback`. The returned function takes the same. |

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props` | [`DebounceProps`](#debounceprops)\<`A`, `T`\> | The function to run and its timing, `{ callback, ms, leading, trailing, maxWait, signal }`. |

#### Returns

[`DebouncedFunction`](#debouncedfunction)\<`A`, `T`\>

The function to call instead of `callback`, with the methods
`cancel()`, `flush()` and `pending()`. It returns `undefined`.

#### Remarks

**Calls.** Call the returned function instead of `callback`: it takes the
same `this` and arguments, which it passes on without checking them, and
returns `undefined`, even when `callback` runs at once. Each call starts
the wait again, and when `ms` pass without a call, the last call runs, on
the trailing edge. Only the last call runs: the arguments of the others are
dropped.

**Leading and trailing.** With `leading: true`, the first call of a burst
runs at once, inside the call, and a burst starts when `ms` have passed
since the previous call. With `maxWait`, a call that comes `maxWait` or more
after the last run, when no wait is open, also starts a burst, so with
`trailing: false` a burst that goes on runs on the leading edge about every
`maxWait` milliseconds. With both `leading` and `trailing`, a call that
comes alone runs once, at once: the run at the end happens only if another
call came in the meantime. With `trailing: false`, the calls that come
while the function waits are dropped. `leading` and `trailing` can't both be
`false`.

**maxWait.** A burst that never stops never ends, so without `maxWait` it
never runs on the trailing edge. With `maxWait`, the waiting call runs as
soon as `ms` have passed since the last call or `maxWait` since the last
run, or since the burst started if nothing has run in it yet, so a burst
that goes on runs at least every `maxWait` milliseconds.

**Methods.** `cancel()` drops the waiting call; the next call starts
afresh, as the first one did. `flush()` runs the waiting call now, if there
is one, and ends the wait; with `trailing: false`, it drops the waiting call
instead. The burst goes on after `flush()`: a call that comes within `ms` of
the previous one waits, instead of running on the leading edge, while after
`cancel()` it starts afresh. `pending()` returns `true` when a call is
waiting to run, that is, when `flush()` would run `callback`.

**Time.** It is measured with `Date.now()`. With `maxWait`, a call that
comes after the time is up runs at once, inside the call, so `callback`
still runs on time in a long synchronous loop, where no timer can fire. If
the system clock jumps, the waiting call runs at the end of the current
wait, never later. A waiting call keeps a Node.js process running until it
runs, as any timer does.

**Errors.** A call that runs at once, on the leading edge or through
`flush()`, throws the error of `callback` to the code that called it. A
delayed call runs from a timer, so its error becomes an uncaught
exception, which stops a Node.js process by default. A promise returned by
`callback` is never awaited, not even on the leading edge, so if it
rejects, the rejection is unhandled. Handle errors inside `callback`, with
`try`/`catch` or `.catch`. The state is updated before `callback` runs, so
after an error the next call works as usual, and `callback` can call the
function again: that counts as a new call.

**Stopping early.** Aborting `signal` drops the waiting call without
running it and turns the function off for good: calling it, `flush()` and
`cancel()` do nothing, and `pending()` returns `false`. With a signal that
is already aborted, `debounce` doesn't throw: it returns a function that
never runs `callback`. The function adds one `abort` listener when it is
created and removes it only when the signal aborts, so functions created on
a long-lived signal add up listeners.

Invalid props throw when `debounce` is called: a `TypeError` for a value of
the wrong type and a `RangeError` for a value of the right type that is not
allowed. The checks run in this order, and the first that fails is thrown:
`props`, `callback`, `ms`, `leading`, `trailing`, `maxWait` and `signal`,
each one's type before its value, then `maxWait` against `ms` and last
`leading` with `trailing`.

#### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function (for example a callback passed in place of the props).
- `callback must be a function`: `callback` is not a function, for example `undefined` or a promise.
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"300"`, `null` or missing.
- `leading must be a boolean if defined`: `leading` is defined but is not a boolean, for example `null`, `"true"` or `1`.
- `trailing must be a boolean if defined`: `trailing` is defined but is not a boolean, for example `null`, `"true"` or `1`.
- `maxWait must be a positive number if defined (at most 2147483647)`: `maxWait` is defined but is not a number, for example `"500"` or `null`.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null` or an `AbortController` (pass `controller.signal` instead).

#### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
- `maxWait must be a positive number if defined (at most 2147483647)`: `maxWait` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
- `maxWait must be greater than or equal to ms`: `maxWait` is less than `ms`.
- `leading and trailing must not both be false`: `leading` and `trailing` are both `false`, so `callback` would never run.

#### Example

```ts
import { debounce } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

const texts: string[] = [];
const search = debounce({ callback: (text: string) => texts.push(text), ms: 300 });
search("t");
search("ts");
search("tss"); // three calls in a row: one run, 300 ms after the last, with its argument
await sleep(300);
console.log(texts); // => ["tss"]
```

#### See

 - [examples/async/debounce/](https://github.com/thainanluiz/TSSuper/tree/main/examples/async/debounce), from the basic use to the advanced ones
 - [Choosing between debounce and throttle](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-debounce-and-throttle)

#### Since

0.3.1

***

### mapLimit()

> **mapLimit**\<`T`, `R`\>(`props`): `Promise`\<`Awaited`\<`R`\>[]\>

Call `callback` with each item, at most `concurrency` calls at a time, and
get the results in the order of the items.

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-t-1"></a> `T` | The type of the items. |
| <a id="type-parameter-r"></a> `R` | What `callback` returns: a value or a promise, whose awaited value goes into the results. |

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
empty array. However `mapLimit` ends, its abort listener is removed.
`mapLimit` returns only the promise, with no `cancel` function: stop it
with the signal.

**Details.**
- An empty array resolves with `[]` without calling anything.
- The results are a new array; `items` is not changed.
- It runs in a loop, not by recursion, so any number of items is fine:
  100,000 items take tens of milliseconds of overhead in Node.js.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed. The checks run in this order, and the first that
fails is thrown: `props`, `items`, `callback`, `concurrency` and `signal`,
each one's type before its value.

#### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function (for example the callback passed in place of the props).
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

// At most 2 calls at a time; the results keep the order of the items
const doubled = await mapLimit({ items: [1, 2, 3], concurrency: 2, callback: async (n) => n * 2 });
console.log(doubled); // => [2, 4, 6]
```

#### See

 - [examples/async/mapLimit/](https://github.com/thainanluiz/TSSuper/tree/main/examples/async/mapLimit), from the basic use to the advanced ones
 - [Choosing between delay and async](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async)

#### Since

0.2.2

***

### retry()

> **retry**\<`R`\>(`fn`, `options?`): `Promise`\<`Awaited`\<`R`\>\>

Call `fn` until it succeeds, up to `attempts` calls in all, waiting `delay`
milliseconds after each failure.

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-r-1"></a> `R` | What `fn` returns: a value or a promise, whose awaited value the promise of `retry` resolves with. |

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `fn` | (`attempt`, `signal`) => `R` | The work to try, called with the number of the call and a signal. It can return a value or a promise. |
| `options?` | [`RetryOptions`](#retryoptions) | The options, `{ attempts, delay, shouldRetry, signal }`. Optional. |

#### Returns

`Promise`\<`Awaited`\<`R`\>\>

A promise that resolves with the result of the first call that
succeeds. It rejects with the error of the last call; with the signal's
reason; with the error that `shouldRetry` or the `delay` function throws; or
with a `TypeError` or a `RangeError`, `delay must return a number from 0 to
2147483647`, when the `delay` function returns anything else.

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
promise is rejected from the start. However `retry` ends, its abort listener
is removed. `retry` returns only the promise, with no `cancel` function:
stop it with the signal.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed. The checks run in this order, and the first that
fails is thrown: `fn`, `options`, `attempts`, `delay`, `shouldRetry` and
`signal`, each one's type before its value.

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

// The first call fails, so retry calls it again
const result = await retry((attempt) => {
  if (attempt === 1) throw new Error("Not yet");
  return "ok";
});
console.log(result); // => ok
```

Exponential backoff with full jitter: a random wait of up to 100, 200, 400…
milliseconds after the first, second, third… failure, never more than 5
seconds.

```ts
import { retry, type TaskSignal } from "@thainanluiz/tssuper/async";

// fetch resolves even on an HTTP error, so throw to have it retried
async function load(signal: TaskSignal) {
  const response = await fetch("https://example.com/data.json", { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

const response = await retry((_, signal) => load(signal), {
  attempts: 5,
  delay: ({ attempt }) => Math.random() * Math.min(100 * 2 ** (attempt - 1), 5000),
});
```

#### See

 - [examples/async/retry/](https://github.com/thainanluiz/TSSuper/tree/main/examples/async/retry), from the basic use to the advanced ones
 - [Choosing between delay and async](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async)

#### Since

0.2.2

***

### throttle()

> **throttle**\<`A`, `T`\>(`props`): [`ThrottledFunction`](#throttledfunction)\<`A`, `T`\>

Make a function that runs `callback` at most once every `ms` milliseconds,
with the `this` and the arguments of the last call.

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-a-1"></a> `A` *extends* `unknown`[] | The types of the arguments of `callback`, as a tuple. The returned function takes the same. |
| <a id="type-parameter-t-2"></a> `T` | The type of the `this` of `callback`. The returned function takes the same. |

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props` | [`ThrottleProps`](#throttleprops)\<`A`, `T`\> | The function to run and its timing, `{ callback, ms, leading, trailing, signal }`. |

#### Returns

[`ThrottledFunction`](#throttledfunction)\<`A`, `T`\>

The function to call instead of `callback`, with the methods
`cancel()`, `flush()` and `pending()`. It returns `undefined`.

#### Remarks

**Calls.** Call the returned function instead of `callback`: it takes the
same `this` and arguments, which it passes on without checking them, and
returns `undefined`. Every run opens a window of `ms`: the calls that come
within it wait, and at its end the last of them runs, on the trailing edge,
and opens another window. When no call is waiting, the window closes, and
the next call runs at once, on the leading edge. So a burst that goes on
runs `callback` exactly every `ms`, and two runs are never less than `ms`
apart, unless `cancel()` starts afresh or `flush()` runs one early.

**Leading and trailing.** With `leading: false`, a call that comes when no
window is open opens one without running, and runs at its end. With
`trailing: false`, the calls that come within a window are dropped. With
both on, a call that comes alone runs once, at once. `leading` and
`trailing` can't both be `false`. There is no `maxWait`: a waiting call
never waits more than `ms`.

**Methods.** `cancel()` drops the waiting call and closes the window; the
next call starts afresh, as the first one did. `flush()` runs the waiting
call now, if there is one, and the next window counts from that run; with
no call waiting, it does nothing. `pending()` returns `true` when a call is
waiting to run, that is, when `flush()` would run `callback`.

**Time.** It is measured with `Date.now()`. A call that comes after the
window is over, while its timer could not fire (in a long synchronous
loop), gets what the timer would have done: the waiting call runs at once,
inside the call, with the arguments of this last call; if no call was
waiting, the call runs at once with `leading`, or opens a new window
without `leading`. If the system clock jumps, the waiting call runs at the
end of the current window, never later. A waiting call keeps a Node.js
process running until it runs, as any timer does.

**Errors.** A call that runs at once, on the leading edge or through
`flush()`, throws the error of `callback` to the code that called it. A
delayed call runs from a timer, so its error becomes an uncaught
exception, which stops a Node.js process by default. A promise returned by
`callback` is never awaited, not even on the leading edge, so if it
rejects, the rejection is unhandled. Handle errors inside `callback`, with
`try`/`catch` or `.catch`. The state is updated before `callback` runs, so
after an error the next call works as usual, and `callback` can call the
function again: that call waits for the window the run opened.

**Stopping early.** Aborting `signal` drops the waiting call without
running it and turns the function off for good: calling it, `flush()` and
`cancel()` do nothing, and `pending()` returns `false`. With a signal that
is already aborted, `throttle` doesn't throw: it returns a function that
never runs `callback`. The function adds one `abort` listener when it is
created and removes it only when the signal aborts, so functions created on
a long-lived signal add up listeners.

Invalid props throw when `throttle` is called: a `TypeError` for a value of
the wrong type and a `RangeError` for a value of the right type that is not
allowed. The checks run in this order, and the first that fails is thrown:
`props`, `callback`, `ms`, `leading`, `trailing` and `signal`, each one's
type before its value, and last `leading` with `trailing`.

#### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function (for example a callback passed in place of the props).
- `callback must be a function`: `callback` is not a function, for example `undefined` or a promise.
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"100"`, `null` or missing.
- `leading must be a boolean if defined`: `leading` is defined but is not a boolean, for example `null`, `"true"` or `1`.
- `trailing must be a boolean if defined`: `trailing` is defined but is not a boolean, for example `null`, `"true"` or `1`.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null` or an `AbortController` (pass `controller.signal` instead).

#### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
- `leading and trailing must not both be false`: `leading` and `trailing` are both `false`, so `callback` would never run.

#### Example

```ts
import { throttle } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

const runs: number[] = [];
const save = throttle({ callback: (n: number) => runs.push(n), ms: 300 });
for (let n = 1; n <= 5; n++) save(n); // the first runs at once, the last 300 ms later
await sleep(300);
console.log(runs); // => [1, 5]
```

#### See

 - [examples/async/throttle/](https://github.com/thainanluiz/TSSuper/tree/main/examples/async/throttle), from the basic use to the advanced ones
 - [Choosing between debounce and throttle](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-debounce-and-throttle)

#### Since

0.3.1

***

### timeout()

> **timeout**\<`R`\>(`props`): `Promise`\<`Awaited`\<`R`\>\>

Run `task` with a time limit: the promise rejects with a `TimeoutError` if
the task hasn't settled after `ms` milliseconds.

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-r-2"></a> `R` | What `task` returns: a value or a promise, whose awaited value the promise of `timeout` resolves with. |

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
type that is not allowed. The checks run in this order, and the first that
fails is thrown: `props`, `task`, `ms` and `signal`, each one's type before
its value.

#### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function (for example the task passed in place of the props).
- `task must be a function`: `task` is not a function, for example a promise, `null` or missing.
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"1000"`, `null` or missing.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null` or an `AbortController` (pass `controller.signal` instead).

#### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.

#### Examples

```ts
import { timeout } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

// A task that takes 5 seconds, given 1: the promise rejects, and the task's signal aborts
await timeout({ task: (signal) => sleep(5000, { signal }), ms: 1000 }).catch((error) => {
  console.log(error.name); // => TimeoutError
});
```

With [retry](#retry), each attempt gets its own time limit:

```ts
import { retry, timeout, type TaskSignal } from "@thainanluiz/tssuper/async";

// fetch resolves even on an HTTP error, so throw to have it retried
async function load(signal: TaskSignal) {
  const response = await fetch("https://example.com/data.json", { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

// Up to 3 requests, each with 5 seconds to answer, 1 second apart
const response = await retry(() => timeout({ task: load, ms: 5000 }), { attempts: 3, delay: 1000 });
```

#### See

 - [examples/async/timeout/](https://github.com/thainanluiz/TSSuper/tree/main/examples/async/timeout), from the basic use to the advanced ones
 - [Choosing between delay and async](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async)

#### Since

0.2.2

## Type Aliases

### DebounceProps

> **DebounceProps**\<`A`, `T`\> = `object`

The props of [debounce](#debounce).

#### Since

0.3.1

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-a-2"></a> `A` *extends* `unknown`[] | The types of the arguments of `callback`, as a tuple. The function that `debounce` returns takes the same. |
| <a id="type-parameter-t-3"></a> `T` | The type of the `this` of `callback`. The function that `debounce` returns takes the same. |

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-callback"></a> `callback` | (`this`, ...`args`) => `unknown` | The function to run less often. It runs with the `this` and the arguments of the last call, and what it returns is ignored, even a promise. **Since** 0.3.1 |
| <a id="property-ms"></a> `ms` | `number` | The pause in milliseconds that ends a burst of calls: `callback` runs once `ms` pass without a call. A positive number up to 2147483647, fractions included, as `ms` in the `delay` module. **Since** 0.3.1 |
| <a id="property-leading"></a> `leading?` | `boolean` | Run the first call of a burst at once, inside the call. A burst starts when `ms` have passed since the previous call or, with `maxWait`, when a call comes `maxWait` or more after the last run and no wait is open. Defaults to `false` when omitted or `undefined`. **Since** 0.3.1 |
| <a id="property-trailing"></a> `trailing?` | `boolean` | Run the waiting call when the burst ends, with the `this` and the arguments of the last call. With `false`, the calls that come while the function waits are dropped. Defaults to `true` when omitted or `undefined`. `leading` and `trailing` can't both be `false`. **Since** 0.3.1 |
| <a id="property-maxwait"></a> `maxWait?` | `number` | The longest a call can wait, in milliseconds: in a burst that never stops, the waiting call runs as soon as `maxWait` have passed since the last run, or since the burst started if nothing has run in it yet. A positive number up to 2147483647, and not less than `ms`. Without it, or with `undefined`, a burst that never stops never runs on the trailing edge. **Since** 0.3.1 |
| <a id="property-signal"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts, the waiting call is dropped and the function never runs `callback` again. `undefined` is the same as omitting it. **Since** 0.3.1 |

***

### DebouncedFunction()

> **DebouncedFunction**\<`A`, `T`\> = `void`

The function that [debounce](#debounce) returns: call it instead of `callback`,
with the same `this` and arguments. It returns `undefined`.

#### Remarks

It has the same shape as [ThrottledFunction](#throttledfunction), so one can stand for
the other.

#### Since

0.3.1

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-a-3"></a> `A` *extends* `unknown`[] | The types of the arguments of `callback`, as a tuple. |
| <a id="type-parameter-t-4"></a> `T` | The type of the `this` of `callback`. |

> **DebouncedFunction**(`this`, ...`args`): `void`

Runs `callback` at once (on the leading edge) or after a pause of `ms`
(on the trailing edge), with the `this` and the arguments of the last
call. Returns `undefined`.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `this` | `T` |
| ...`args` | `A` |

#### Returns

`void`

#### Since

0.3.1

#### Methods

##### cancel()

> **cancel**(): `void`

Drops the waiting call and clears the timer. The next call starts afresh,
as the first one did.

###### Returns

`void`

###### Since

0.3.1

##### flush()

> **flush**(): `void`

Runs the waiting call now, if there is one, and ends the wait. With
`trailing: false`, it drops the waiting call instead. The burst goes on:
a call that comes within `ms` of the previous one waits, instead of
running on the leading edge. Use `cancel()` to start afresh.

###### Returns

`void`

###### Since

0.3.1

##### pending()

> **pending**(): `boolean`

Returns `true` when a call is waiting to run, that is, when `flush()`
would run `callback`.

###### Returns

`boolean`

###### Since

0.3.1

***

### MapLimitProps

> **MapLimitProps**\<`T`, `R`\> = `object`

The props of [mapLimit](#maplimit).

#### Since

0.2.2

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-t-5"></a> `T` | The type of the items. |
| <a id="type-parameter-r-3"></a> `R` | What `callback` returns: a value or a promise, whose awaited value goes into the results. |

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-items"></a> `items` | readonly `T`[] | The items to map, an array. Typed arrays, sets and other iterables are not accepted: spread them into an array first, as in `[...set]`. Its `length` is read once, when `mapLimit` is called, and each item when its call starts; a hole of a sparse array is passed as `undefined`. **Since** 0.2.2 |
| <a id="property-callback-1"></a> `callback` | (`item`, `index`, `signal`) => `R` | Called with each item, its index and a signal, at most `concurrency` at a time. The signal is the same for every call: it aborts at the first failure (with that error) or when `signal` aborts (with its reason). It can return a value or a promise. **Since** 0.2.2 |
| <a id="property-concurrency"></a> `concurrency` | `number` | The most calls in progress at a time, a positive integer up to 9007199254740991. There is no "no limit" value: pass `Math.max(items.length, 1)`, since `0` is rejected even for an empty array. **Since** 0.2.2 |
| <a id="property-signal-1"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts, no other call starts, the signal given to `callback` aborts with the same reason, and the promise rejects with it. `undefined` is the same as omitting it. **Since** 0.2.2 |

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
| <a id="property-signal-2"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts, the wait or the call in progress is abandoned, the signal given to `fn` aborts with the same reason, and the promise rejects with it. `undefined` is the same as omitting it. **Since** 0.2.2 |

***

### TaskSignal

> **TaskSignal** = *typeof* `globalThis` *extends* `object` ? `S` : [`AbortSignalLike`](#abortsignallike)

The type of the signal that [retry](#retry), [timeout](#timeout) and
[mapLimit](#maplimit) give to the work they start, such as the `fn` of `retry`:
the global `AbortSignal` when your typings declare one (the DOM or the
Node.js typings), so it can be passed to `fetch` as it is, and
[AbortSignalLike](#abortsignallike) otherwise.

#### Remarks

At run time it is always a real `AbortSignal`, from an `AbortController` that
the function creates each time it is called: one signal for the whole call,
shared by all the attempts of `retry` and all the items of `mapLimit`. Pass
it on to the work you start, so that the work stops too, not only the wait
for it.

#### Example

```ts
import { retry, type TaskSignal } from "@thainanluiz/tssuper/async";

// With the DOM or the Node.js typings, TaskSignal is AbortSignal, so fetch accepts it
function load(attempt: number, signal: TaskSignal) {
  return fetch(`https://example.com/page/${attempt}`, { signal });
}
const response = await retry(load);
```

#### Since

0.2.2

***

### ThrottleProps

> **ThrottleProps**\<`A`, `T`\> = `object`

The props of [throttle](#throttle). There is no `maxWait`: a waiting call never
waits more than `ms`.

#### Since

0.3.1

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-a-4"></a> `A` *extends* `unknown`[] | The types of the arguments of `callback`, as a tuple. The function that `throttle` returns takes the same. |
| <a id="type-parameter-t-6"></a> `T` | The type of the `this` of `callback`. The function that `throttle` returns takes the same. |

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-callback-2"></a> `callback` | (`this`, ...`args`) => `unknown` | The function to run less often. It runs with the `this` and the arguments of the call that runs, and what it returns is ignored, even a promise. **Since** 0.3.1 |
| <a id="property-ms-1"></a> `ms` | `number` | The shortest time between two runs, in milliseconds: every run opens a window of `ms`. A positive number up to 2147483647, fractions included, as `ms` in the `delay` module. **Since** 0.3.1 |
| <a id="property-leading-1"></a> `leading?` | `boolean` | Run a call that comes when no window is open at once, inside the call. With `false`, that call opens a window without running and runs at its end. Defaults to `true` when omitted or `undefined`. **Since** 0.3.1 |
| <a id="property-trailing-1"></a> `trailing?` | `boolean` | Run the last call that came within a window when the window ends. With `false`, the calls that come within a window are dropped. Defaults to `true` when omitted or `undefined`. `leading` and `trailing` can't both be `false`. **Since** 0.3.1 |
| <a id="property-signal-3"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts, the waiting call is dropped and the function never runs `callback` again. `undefined` is the same as omitting it. **Since** 0.3.1 |

***

### ThrottledFunction()

> **ThrottledFunction**\<`A`, `T`\> = `void`

The function that [throttle](#throttle) returns: call it instead of `callback`,
with the same `this` and arguments. It returns `undefined`.

#### Remarks

It has the same shape as [DebouncedFunction](#debouncedfunction), so one can stand for
the other.

#### Since

0.3.1

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-a-5"></a> `A` *extends* `unknown`[] | The types of the arguments of `callback`, as a tuple. |
| <a id="type-parameter-t-7"></a> `T` | The type of the `this` of `callback`. |

> **ThrottledFunction**(`this`, ...`args`): `void`

Runs `callback` at once when no window is open (on the leading edge), or
at the end of the window (on the trailing edge), with the `this` and the
arguments of the last call. Returns `undefined`.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `this` | `T` |
| ...`args` | `A` |

#### Returns

`void`

#### Since

0.3.1

#### Methods

##### cancel()

> **cancel**(): `void`

Drops the waiting call, clears the timer and closes the window. The next
call starts afresh, as the first one did.

###### Returns

`void`

###### Since

0.3.1

##### flush()

> **flush**(): `void`

Runs the waiting call now, if there is one, and the next window counts
from that run. With no call waiting, it does nothing.

###### Returns

`void`

###### Since

0.3.1

##### pending()

> **pending**(): `boolean`

Returns `true` when a call is waiting to run, that is, when `flush()`
would run `callback`.

###### Returns

`boolean`

###### Since

0.3.1

***

### TimeoutProps

> **TimeoutProps**\<`R`\> = `object`

The props of [timeout](#timeout).

#### Since

0.2.2

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-r-4"></a> `R` | What `task` returns: a value or a promise, whose awaited value the promise of `timeout` resolves with. |

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-task"></a> `task` | (`signal`) => `R` | The work to limit, called right away with a signal that aborts when the time runs out (with the timeout error) or when `signal` aborts (with its reason). It can return a value or a promise. A promise you already have can be passed as `() => promise`, but then only the wait for it stops. **Since** 0.2.2 |
| <a id="property-ms-2"></a> `ms` | `number` | The time limit in milliseconds, counted from the call to `timeout`: a positive number up to 2147483647, fractions included, as `ms` in the `delay` module. **Since** 0.2.2 |
| <a id="property-signal-4"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts, the signal given to `task` aborts with the same reason and the promise rejects with it. `undefined` is the same as omitting it. **Since** 0.2.2 |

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

// Pass an optional signal on, even with exactOptionalPropertyTypes
async function load(signal?: AbortSignalLike) {
  return retry(() => "loaded", { signal });
}
console.log(await load()); // => loaded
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

###### Since

0.2.2

##### removeEventListener()

> **removeEventListener**(`type`, `listener`): `void`

Called with `"abort"` and the same listener to stop being notified:
`retry`, `timeout` and `mapLimit` call it when their promise settles,
however it settles. `debounce` and `throttle` call it only when the signal
aborts, since their `cancel()` and `flush()` don't turn them off.

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `type` | `"abort"` |
| `listener` | () => `void` |

###### Returns

`void`

###### Since

0.2.2

#### Properties

| Property | Modifier | Type | Description |
| ------ | ------ | ------ | ------ |
| <a id="property-aborted"></a> `aborted` | `readonly` | `boolean` | `true` once the signal has been aborted. **Since** 0.2.2 |
| <a id="property-reason"></a> `reason?` | `readonly` | `unknown` | The value the signal was aborted with. `retry`, `timeout` and `mapLimit` reject with it or, when it is `undefined`, with an `Error` named `"AbortError"`. Old runtimes and some polyfills leave it `undefined`. **Since** 0.2.2 |
