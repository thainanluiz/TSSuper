# delay

Delays and repeated calls that can be stopped early: [fixedDelay](#fixeddelay),
[fixedRepeater](#fixedrepeater) and [sleep](#sleep).

Import the functions and types by name from `@thainanluiz/tssuper/delay`,
added in 0.2.0, or use the `delay` namespace of the package root, added in
0.0.10.

## Stopping early: `cancel()` and `signal`

Every function in `delay` accepts an optional `signal`, such as the `signal`
of an `AbortController` (added in 0.2.0). `fixedDelay` and `fixedRepeater`
also return a `cancel` function. They stop the work in different ways:

| | `cancel()` | Aborting `signal` |
| --- | --- | --- |
| The promise | Resolves, as if the work had ended: `fixedDelay` with the elapsed time if `returnElapsed` is `true`, `fixedRepeater` with the number of calls made | Rejects with `signal.reason`, or with an `Error` named `"AbortError"` if the signal has no reason |
| Meant for | The code that started the work and holds `{ promise, cancel }`, to end it as a normal outcome | Code that passes one signal to several operations, such as a `fetch` call and a wait, to stop all of them when the whole task is aborted |
| Available in | `fixedDelay`, `fixedRepeater` | `fixedDelay`, `fixedRepeater`, `sleep` |

Rejecting is what `fetch` and other standard APIs do on abort, and it stops
the code that awaits the promise. A loop that waits between steps ends at the
first `await` after the abort, instead of running on without waiting:

```ts
import { delay } from "@thainanluiz/tssuper";

const controller = new AbortController();
setTimeout(() => controller.abort(), 3500);

try {
  for (;;) {
    // Printed at 0, 1, 2 and 3 seconds
    console.log("checking"); // => checking
    await delay.sleep(1000, { signal: controller.signal });
  }
} catch (error) {
  console.log((error as Error).name); // => AbortError
}
```

The rules for the signal are the same in every function of `delay` and
`async` that returns a promise (`async.debounce` and `async.throttle`, which
return a function, have rules of their own): see
[Stopping early with a signal](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal).
Its type is [AbortSignalLike](#abortsignallike). With `cancel()`, whichever comes first
settles the promise, and the other then does nothing: `cancel()` after an
abort, an abort after `cancel()`, and `cancel()` when the signal was already
aborted. To stop a delay or a repeater without a rejection to handle, use
`cancel()` instead of the signal.

## Functions

### fixedDelay()

#### Call Signature

> **fixedDelay**(`props`): `object`

Wait `ms` milliseconds, or `breakAt` milliseconds if that is shorter, or
until `cancel` is called or `signal` aborts.

##### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props` | [`FixedDelayProps`](#fixeddelayprops) & `object` | The delay, `{ ms, breakAt, signal }`, with `returnElapsed` omitted or `false`. |

##### Returns

An object `{ promise, cancel }`. The promise resolves with
`undefined` when the delay ends: after `ms`, after `breakAt` if that is
shorter, or when `cancel` is called. It rejects only if `signal` aborts,
with the signal's reason. `cancel` ends the delay, clears the pending timers
and resolves the promise right away; calling it after the delay has ended
does nothing.

###### promise

> **promise**: `Promise`\<`void`\>

Resolves with undefined when the delay ends, or rejects with the signal's reason if `signal` aborts.

###### cancel

> **cancel**: () => `void`

Ends the delay immediately and resolves the promise with `undefined`. Does nothing once the promise has settled.

###### Returns

`void`

##### Remarks

**Stopping early.** If `signal` aborts, the timers are cleared and the
promise rejects with the signal's reason, or with an Error named
"AbortError" and the message "This operation was aborted" if the signal has
no reason. If the signal is already aborted, the promise is rejected from
the start and no timer is started. `cancel` resolves the promise instead.

**Details.**
- The elapsed time is measured with `Date.now()`. It is usually a few
  milliseconds more than the delay, because timers fire late rather than
  early, and a change to the system clock during the delay changes it:
  setting the clock back can even make it negative. In Firefox, which
  reduces the precision of the clock on purpose, it can also be a few
  milliseconds less than the delay.
- `ms` and `breakAt` can be fractions, such as `0.5`. The runtime truncates
  them to whole milliseconds, and Node.js waits at least 1 ms.
- The limit of 2147483647 ms (about 24.8 days) is the largest delay that
  `setTimeout` accepts. Larger values would overflow and fire almost at once.

**Environment notes.**
- The pending timer keeps a Node.js process running until the delay ends,
  `cancel` is called or `signal` aborts.
- Browsers may slow down timers in background tabs, which makes the delay
  longer.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed. The checks run in this order, and the first that
fails is thrown: `props`, `ms`, `breakAt`, `returnElapsed` and `signal`, each
one's type before its value.

##### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"1000"`, `null` or missing.
- `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is defined but is not a number, for example `null` or `"500"`.
- `returnElapsed must be a boolean if defined`: `returnElapsed` is defined but is not a boolean, for example `null`, `"true"` or `1`.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null`, an `AbortController` (pass `controller.signal` instead) or an `EventTarget`.

##### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
- `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is `0`, negative, `NaN`, `Infinity` or above 2147483647.

##### Example

```ts
import { fixedDelay } from "@thainanluiz/tssuper/delay";

// Wait up to 5 seconds; cancel() ends the wait early, and the promise resolves
const { promise, cancel } = fixedDelay({ ms: 5000 });
setTimeout(cancel, 1000);
console.log(await promise); // => undefined
```

##### See

 - [examples/delay/fixedDelay/](https://github.com/thainanluiz/TSSuper/tree/main/examples/delay/fixedDelay), from the basic use to the advanced ones
 - [Stopping early with a signal](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal)
 - [Choosing between delay and async](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async)

##### Since

0.0.10

#### Call Signature

> **fixedDelay**(`props`): `object`

Wait `ms` milliseconds, or `breakAt` milliseconds if that is shorter, or
until `cancel` is called or `signal` aborts.

##### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props` | [`FixedDelayProps`](#fixeddelayprops) & `object` | The delay, `{ ms, breakAt, signal }`, with `returnElapsed: true`. |

##### Returns

An object `{ promise, cancel }`. The promise resolves with the
elapsed time in milliseconds when the delay ends: after `ms`, after `breakAt`
if that is shorter, or when `cancel` is called. It rejects only if `signal`
aborts, with the signal's reason, even though `returnElapsed` is `true`.
`cancel` ends the delay, clears the pending timers and resolves the promise
right away; calling it after the delay has ended does nothing.

###### promise

> **promise**: `Promise`\<`number`\>

Resolves with the elapsed time in milliseconds when the delay ends, or rejects with the signal's reason if `signal` aborts.

###### cancel

> **cancel**: () => `void`

Ends the delay immediately and resolves the promise with the elapsed time. Does nothing once the promise has settled.

###### Returns

`void`

##### Remarks

**Stopping early.** If `signal` aborts, the timers are cleared and the
promise rejects with the signal's reason, or with an Error named
"AbortError" and the message "This operation was aborted" if the signal has
no reason. If the signal is already aborted, the promise is rejected from
the start and no timer is started. `cancel` resolves the promise instead.

**Details.**
- The elapsed time is measured with `Date.now()`. It is usually a few
  milliseconds more than the delay, because timers fire late rather than
  early, and a change to the system clock during the delay changes it:
  setting the clock back can even make it negative. In Firefox, which
  reduces the precision of the clock on purpose, it can also be a few
  milliseconds less than the delay.
- `ms` and `breakAt` can be fractions, such as `0.5`. The runtime truncates
  them to whole milliseconds, and Node.js waits at least 1 ms.
- The limit of 2147483647 ms (about 24.8 days) is the largest delay that
  `setTimeout` accepts. Larger values would overflow and fire almost at once.

**Environment notes.**
- The pending timer keeps a Node.js process running until the delay ends,
  `cancel` is called or `signal` aborts.
- Browsers may slow down timers in background tabs, which makes the delay
  longer.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed. The checks run in this order, and the first that
fails is thrown: `props`, `ms`, `breakAt`, `returnElapsed` and `signal`, each
one's type before its value.

##### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"1000"`, `null` or missing.
- `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is defined but is not a number, for example `null` or `"500"`.
- `returnElapsed must be a boolean if defined`: `returnElapsed` is defined but is not a boolean, for example `null`, `"true"` or `1`.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null`, an `AbortController` (pass `controller.signal` instead) or an `EventTarget`.

##### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
- `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is `0`, negative, `NaN`, `Infinity` or above 2147483647.

##### Example

```ts
import { fixedDelay } from "@thainanluiz/tssuper/delay";

// Wait up to 5 seconds; cancel() ends the wait early, and the promise resolves
// with the time waited
const { promise, cancel } = fixedDelay({ ms: 5000, returnElapsed: true });
setTimeout(cancel, 1000);
console.log(await promise); // => ~1000
```

##### See

 - [examples/delay/fixedDelay/](https://github.com/thainanluiz/TSSuper/tree/main/examples/delay/fixedDelay), from the basic use to the advanced ones
 - [Stopping early with a signal](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal)
 - [Choosing between delay and async](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async)

##### Since

0.0.10

#### Call Signature

> **fixedDelay**(`props`): `object`

Wait `ms` milliseconds, or `breakAt` milliseconds if that is shorter, or
until `cancel` is called or `signal` aborts.

##### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props` | [`FixedDelayProps`](#fixeddelayprops) | The delay, `{ ms, breakAt, returnElapsed, signal }`. |

##### Returns

An object `{ promise, cancel }`. The promise resolves when the
delay ends: after `ms`, after `breakAt` if that is shorter, or when `cancel`
is called. It resolves with the elapsed time in milliseconds if
`returnElapsed` is `true`, and with `undefined` otherwise; its type is
`Promise<number | void>` because `returnElapsed` is a `boolean` known only at
run time, as with props typed as `FixedDelayProps`. It rejects only if
`signal` aborts, with the signal's reason. `cancel` ends the delay, clears
the pending timers and resolves the promise right away; calling it after the
delay has ended does nothing.

###### promise

> **promise**: `Promise`\<`number` \| `void`\>

Resolves when the delay ends, with the elapsed time in milliseconds if `returnElapsed` is true (undefined otherwise), or rejects with the signal's reason if `signal` aborts.

###### cancel

> **cancel**: () => `void`

Ends the delay immediately and resolves the promise, with the elapsed time if `returnElapsed` is true. Does nothing once the promise has settled.

###### Returns

`void`

##### Remarks

**Stopping early.** If `signal` aborts, the timers are cleared and the
promise rejects with the signal's reason, or with an Error named
"AbortError" and the message "This operation was aborted" if the signal has
no reason. If the signal is already aborted, the promise is rejected from
the start and no timer is started. `cancel` resolves the promise instead.

**Details.**
- The elapsed time is measured with `Date.now()`. It is usually a few
  milliseconds more than the delay, because timers fire late rather than
  early, and a change to the system clock during the delay changes it:
  setting the clock back can even make it negative. In Firefox, which
  reduces the precision of the clock on purpose, it can also be a few
  milliseconds less than the delay.
- `ms` and `breakAt` can be fractions, such as `0.5`. The runtime truncates
  them to whole milliseconds, and Node.js waits at least 1 ms.
- The limit of 2147483647 ms (about 24.8 days) is the largest delay that
  `setTimeout` accepts. Larger values would overflow and fire almost at once.

**Environment notes.**
- The pending timer keeps a Node.js process running until the delay ends,
  `cancel` is called or `signal` aborts.
- Browsers may slow down timers in background tabs, which makes the delay
  longer.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed. The checks run in this order, and the first that
fails is thrown: `props`, `ms`, `breakAt`, `returnElapsed` and `signal`, each
one's type before its value.

##### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"1000"`, `null` or missing.
- `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is defined but is not a number, for example `null` or `"500"`.
- `returnElapsed must be a boolean if defined`: `returnElapsed` is defined but is not a boolean, for example `null`, `"true"` or `1`.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null`, an `AbortController` (pass `controller.signal` instead) or an `EventTarget`.

##### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
- `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is `0`, negative, `NaN`, `Infinity` or above 2147483647.

##### Example

```ts
import { fixedDelay } from "@thainanluiz/tssuper/delay";

// Wait up to 5 seconds; cancel() ends the wait early, and the promise resolves
const { promise, cancel } = fixedDelay({ ms: 5000 });
setTimeout(cancel, 1000);
console.log(await promise); // => undefined
```

##### See

 - [examples/delay/fixedDelay/](https://github.com/thainanluiz/TSSuper/tree/main/examples/delay/fixedDelay), from the basic use to the advanced ones
 - [Stopping early with a signal](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal)
 - [Choosing between delay and async](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async)

##### Since

0.0.10

***

### fixedRepeater()

> **fixedRepeater**(`props`): `object`

Call a function a fixed number of times at a fixed interval, without
overlapping calls.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props` | [`FixedRepeaterProps`](#fixedrepeaterprops) | The callback and its timing, `{ callback, ms, times, signal }`. |

#### Returns

An object `{ promise, cancel }`. The promise resolves with `times`
once the last call has finished, including its promise. If the callback
throws or its promise rejects, the repetitions stop and the promise rejects
with that error. If `signal` aborts, the repetitions stop and the promise
rejects right away with the signal's reason; the number of calls made is
lost, so use `cancel` if you need it. `cancel` stops the repetitions and
resolves the promise right away with the number of calls made so far,
counting a call still in progress; calling it after the promise has
settled does nothing. After `cancel` or an abort, nothing the current call
does changes the result: a promise it returned is not awaited and is
ignored even if it rejects, and an error it throws afterwards is ignored.

##### promise

> **promise**: `Promise`\<`number`\>

Resolves with `times` once the last call has finished, or rejects with
the callback's error or the signal's reason.

##### cancel

> **cancel**: () => `void`

Stops the repetitions and resolves the promise with the number of calls made so far.

###### Returns

`void`

#### Remarks

**Timing.** The first call happens `ms` after `fixedRepeater` is called, and
each following call starts `ms` after the previous one started. A call that
takes longer than `ms` delays the next one, which then starts as soon as it
finishes. If the callback returns a promise or another thenable (an object
with a `then` method), the call finishes when that promise settles, so calls
never overlap. With `ms: 500`, a callback that takes 300 ms runs at about
500, 1000 and 1500 ms; one whose promise takes 700 ms runs at about 500, 1200
and 1900 ms. If a callback promise never settles, the repeater waits
forever; call `cancel` or abort the signal to stop it.

**Stopping early.** If `signal` aborts, the repetitions stop and the promise
rejects right away with the signal's reason, or with an Error named
"AbortError" and the message "This operation was aborted" if the signal has
no reason, even while a callback promise is pending. If the signal is
already aborted, the callback is never called and the promise is rejected
from the start. `cancel` resolves the promise with the number of calls made
instead.

**Details.**
- A callback that returns something other than a thenable, such as `42`,
  `null` or `{ then: "not a function" }`, is treated as synchronous.
- If reading `then` from the returned value, or calling it, throws, the
  repetitions stop and the promise rejects with that error.
- A thenable is followed only once, even if it calls its callbacks more than
  once.
- `cancel` before the first call resolves the promise with `0`.
- `ms` can be a fraction, such as `0.5`. The runtime truncates it to whole
  milliseconds, and Node.js waits at least 1 ms.
- The time between calls is measured with `Date.now()`. If the system clock
  jumps during a call, the next wait can be shorter, down to 0, but never
  longer than `ms`.

**Environment notes.**
- Between calls, the pending timer keeps a Node.js process running. While a
  callback promise is pending, the repeater has no timer of its own, so
  whatever the callback is waiting for is what keeps the process running.
- Browsers may slow down timers in background tabs.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed. The checks run in this order, and the first that
fails is thrown: `props`, `callback`, `ms`, `times` and `signal`, each one's
type before its value.

#### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function (for example a callback passed in place of the props).
- `callback must be a function`: `callback` is not a function, for example `undefined` or a promise.
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"1000"`, `null` or missing.
- `times must be a positive integer (at most 9007199254740991)`: `times` is not a number, for example `"3"`, `null` or missing.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal, for example `null`, an `AbortController` (pass `controller.signal` instead) or an `EventTarget`.

#### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
- `times must be a positive integer (at most 9007199254740991)`: `times` is `0`, negative, a fraction, `NaN`, `Infinity` or above 9007199254740991.

#### Example

```ts
import { fixedRepeater } from "@thainanluiz/tssuper/delay";

// "tick" is printed 3 times, 1 second apart, then the number of calls
const { promise } = fixedRepeater({
  callback: () => console.log("tick"), // => tick
  ms: 1000,
  times: 3,
});
console.log(await promise); // => 3
```

#### See

 - [examples/delay/fixedRepeater/](https://github.com/thainanluiz/TSSuper/tree/main/examples/delay/fixedRepeater), from the basic use to the advanced ones
 - [Stopping early with a signal](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal)
 - [Choosing between delay and async](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async)

#### Since

0.0.12

***

### sleep()

> **sleep**(`ms`, `options?`): `Promise`\<`void`\>

Wait `ms` milliseconds, or until `signal` aborts.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `ms` | `number` | Delay in milliseconds (positive, at most 2147483647). |
| `options?` | [`SleepOptions`](#sleepoptions) | The options, `{ signal }`. Optional. |

#### Returns

`Promise`\<`void`\>

A promise that resolves with `undefined` after `ms` milliseconds.
It rejects only if `signal` aborts, with the signal's reason. `sleep`
returns the promise itself, not `{ promise, cancel }`: to stop a wait from
the code that started it, abort its signal, or use `fixedDelay`, which also
has `cancel`, `breakAt` and `returnElapsed`.

#### Remarks

It is a validated `new Promise((resolve) => setTimeout(resolve, ms))` that
can be stopped with an abort signal.

**Stopping early.** If `signal` aborts during the wait, the timer is cleared
and the promise rejects right away with the signal's reason, or with an
Error named "AbortError" and the message "This operation was aborted" if the
signal has no reason. If the signal is already aborted, `sleep` doesn't
throw: it returns a promise that is already rejected, without starting a
timer.

**Details.**
- `ms` follows the same rules as in `fixedDelay`: `sleep(0)` throws a
  `RangeError`, fractions such as `0.5` are truncated by the runtime
  (Node.js waits at least 1 ms), and 2147483647 ms (about 24.8 days) is the
  largest delay `setTimeout` accepts.
- `sleep(500)`, `sleep(500, {})` and `sleep(500, { signal: undefined })` are
  the same.
- The time is not measured. To get the elapsed time, use `fixedDelay` with
  `returnElapsed: true`.

**Environment notes.**
- The pending timer keeps a Node.js process running until the wait ends or
  the signal aborts.
- Browsers may slow down timers in background tabs, which makes the wait
  longer.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed. The checks run in this order, and the first that
fails is thrown: `ms`, `options` and `signal`, each one's type before its
value.

#### Throws

`TypeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number, for example `"1000"`, `null` or missing (`sleep()`).
- `options must be an object if defined`: `options` is defined but is `null`, a primitive, an array or a function.
- `signal must be an AbortSignal if defined`: `options.signal` is defined but is not an abort signal, for example `null`, an `AbortController` (pass `controller.signal` instead) or an `EventTarget`.

#### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.

#### Example

```ts
import { sleep } from "@thainanluiz/tssuper/delay";

await sleep(500); // wait half a second

// A signal stops the wait early: AbortSignal.timeout(1000) aborts after 1 second
// with a TimeoutError, and sleep rejects with it
await sleep(5000, { signal: AbortSignal.timeout(1000) }).catch((error) => {
  console.log(error.name); // => TimeoutError
});
```

#### See

 - [examples/delay/sleep/](https://github.com/thainanluiz/TSSuper/tree/main/examples/delay/sleep), from the basic use to the advanced ones
 - [Stopping early with a signal](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal)
 - [Choosing between delay and async](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-delay-and-async)

#### Since

0.2.0

## Type Aliases

### FixedDelayProps

> **FixedDelayProps** = `object`

The props of [fixedDelay](#fixeddelay).

#### Remarks

A value typed as `FixedDelayProps` makes the `promise` of `fixedDelay` a
`Promise<number | void>`, because its `returnElapsed` is only known at run
time.

#### Example

```ts
import { fixedDelay, type FixedDelayProps } from "@thainanluiz/tssuper/delay";

// Typed as FixedDelayProps, the promise is Promise<number | void>
const props: FixedDelayProps = { ms: 100, returnElapsed: true };
const elapsed = await fixedDelay(props).promise;
console.log(typeof elapsed); // => number
```

#### Since

0.0.10

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-ms"></a> `ms` | `number` | Delay in milliseconds (positive, at most 2147483647). **Since** 0.0.10 |
| <a id="property-breakat"></a> `breakAt?` | `number` | Optional time in milliseconds after which the delay resolves early (positive, at most 2147483647). A value of `ms` or more has no effect. `undefined` is the same as omitting it. **Since** 0.0.10 |
| <a id="property-returnelapsed"></a> `returnElapsed?` | `boolean` | If `true`, the promise resolves with the elapsed time in milliseconds. Defaults to `false` when omitted or `undefined`. **Since** 0.0.10 |
| <a id="property-signal"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts during the delay, the timers are cleared and the promise rejects with the signal's reason, even if `returnElapsed` is true; when it is already aborted, the promise is rejected from the start. `cancel` resolves the promise instead. `undefined` is the same as omitting it. **Since** 0.2.0 |

***

### FixedRepeaterProps

> **FixedRepeaterProps** = `object`

The props of [fixedRepeater](#fixedrepeater).

#### Since

0.0.12

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-callback"></a> `callback` | () => `unknown` | Function called on every repetition. It can be async: if it returns a promise or another thenable (an object with a `then` method), the next call starts `ms` after this one started or as soon as that promise settles, whichever is later, so calls never overlap. If the callback throws or its promise rejects, the repetitions stop and the returned promise rejects with that error. It is called with no arguments, and what it returns, or what its promise resolves with, is ignored. **Since** 0.0.12 |
| <a id="property-ms-1"></a> `ms` | `number` | Time in milliseconds from the start of one call to the start of the next (positive, at most 2147483647). The first call happens `ms` after `fixedRepeater` is called. A call that takes longer than `ms`, including its promise, delays the next one until it finishes. **Since** 0.0.12 |
| <a id="property-times"></a> `times` | `number` | Number of times the callback is called (positive integer, at most 9007199254740991). **Since** 0.0.12 |
| <a id="property-signal-1"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts, the repetitions stop and the promise rejects right away with the signal's reason, even while a callback promise is pending, which is then ignored; when it is already aborted, the callback is never called and the promise is rejected from the start. `cancel` resolves the promise with the number of calls made instead. `undefined` is the same as omitting it. **Since** 0.2.0 |

***

### SleepOptions

> **SleepOptions** = `object`

The options of [sleep](#sleep).

#### Since

0.2.0

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-signal-2"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts during the wait, the timer is cleared and the promise rejects with the signal's reason; when it is already aborted, the promise is rejected from the start. `undefined` is the same as omitting it. **Since** 0.2.0 |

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
is the same type as `async.AbortSignalLike`.

#### Example

```ts
import { sleep, type AbortSignalLike } from "@thainanluiz/tssuper/delay";

// Pass an optional signal on, even with exactOptionalPropertyTypes
async function pause(ms: number, signal?: AbortSignalLike) {
  await sleep(ms, { signal });
}

await pause(100);
```

#### Since

0.2.0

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

0.2.0

##### removeEventListener()

> **removeEventListener**(`type`, `listener`): `void`

Called with `"abort"` and the same listener to stop being notified: the
functions of `delay` call it when their promise settles, however it
settles, `cancel()` included.

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `type` | `"abort"` |
| `listener` | () => `void` |

###### Returns

`void`

###### Since

0.2.0

#### Properties

| Property | Modifier | Type | Description |
| ------ | ------ | ------ | ------ |
| <a id="property-aborted"></a> `aborted` | `readonly` | `boolean` | `true` once the signal has been aborted. **Since** 0.2.0 |
| <a id="property-reason"></a> `reason?` | `readonly` | `unknown` | The value the signal was aborted with. The functions of `delay` reject with it or, when it is `undefined`, with an `Error` named `"AbortError"`. Old runtimes and some polyfills leave it `undefined`. **Since** 0.2.0 |
