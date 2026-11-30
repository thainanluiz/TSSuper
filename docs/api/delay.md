# delay

Delays and repeated calls that can be stopped early: [fixedDelay](#fixeddelay),
[fixedRepeater](#fixedrepeater) and [sleep](#sleep).

Import the functions and types by name from `@thainanluiz/tssuper/delay`, or
use the `delay` namespace of the package root.

## Since

0.2.0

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

An object containing the promise, which resolves with
undefined when the delay ends (or rejects with the signal's reason if
`signal` aborts), and a cancel function that ends it immediately.

###### cancel

> **cancel**: () => `void`

Ends the delay immediately and resolves the promise.

###### Returns

`void`

###### promise

> **promise**: `Promise`\<`void`\>

Resolves with undefined when the delay ends, or rejects with the signal's reason if `signal` aborts.

##### Remarks

If `signal` aborts, the timers are cleared and the promise rejects with the
signal's reason, or with an Error named "AbortError" and the message "This
operation was aborted" if the signal has no reason. If the signal is already
aborted, the promise is rejected from the start and no timer is started.
`cancel` resolves the promise instead.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed.

##### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number.
- `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is defined but is not a number.
- `returnElapsed must be a boolean if defined`: `returnElapsed` is defined but is not a boolean.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal.

##### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
- `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is `0`, negative, `NaN`, `Infinity` or above 2147483647.

##### See

[examples/delay/fixedDelay.ts](https://github.com/thainanluiz/TSSuper/blob/main/examples/delay/fixedDelay.ts)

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

An object containing the promise, which resolves with the
elapsed time in milliseconds when the delay ends (or rejects with the
signal's reason if `signal` aborts), and a cancel function that ends it
immediately.

###### cancel

> **cancel**: () => `void`

Ends the delay immediately and resolves the promise.

###### Returns

`void`

###### promise

> **promise**: `Promise`\<`number`\>

Resolves with the elapsed time in milliseconds when the delay ends, or rejects with the signal's reason if `signal` aborts.

##### Remarks

If `signal` aborts, the timers are cleared and the promise rejects with the
signal's reason, or with an Error named "AbortError" and the message "This
operation was aborted" if the signal has no reason. If the signal is already
aborted, the promise is rejected from the start and no timer is started.
`cancel` resolves the promise instead.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed.

##### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number.
- `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is defined but is not a number.
- `returnElapsed must be a boolean if defined`: `returnElapsed` is defined but is not a boolean.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal.

##### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
- `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is `0`, negative, `NaN`, `Infinity` or above 2147483647.

##### See

[examples/delay/fixedDelay.ts](https://github.com/thainanluiz/TSSuper/blob/main/examples/delay/fixedDelay.ts)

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

An object containing the promise, which resolves when the
delay ends with the elapsed time in milliseconds if returnElapsed is true
(undefined otherwise) or rejects with the signal's reason if `signal`
aborts, and a cancel function that ends it immediately.

###### cancel

> **cancel**: () => `void`

Ends the delay immediately and resolves the promise.

###### Returns

`void`

###### promise

> **promise**: `Promise`\<`number` \| `void`\>

Resolves when the delay ends, with the elapsed time in milliseconds if `returnElapsed` is true (undefined otherwise), or rejects with the signal's reason if `signal` aborts.

##### Remarks

If `signal` aborts, the timers are cleared and the promise rejects with the
signal's reason, or with an Error named "AbortError" and the message "This
operation was aborted" if the signal has no reason. If the signal is already
aborted, the promise is rejected from the start and no timer is started.
`cancel` resolves the promise instead.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed.

##### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number.
- `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is defined but is not a number.
- `returnElapsed must be a boolean if defined`: `returnElapsed` is defined but is not a boolean.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal.

##### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
- `breakAt must be a positive number if defined (at most 2147483647)`: `breakAt` is `0`, negative, `NaN`, `Infinity` or above 2147483647.

##### See

[examples/delay/fixedDelay.ts](https://github.com/thainanluiz/TSSuper/blob/main/examples/delay/fixedDelay.ts)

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

An object containing the promise and a cancel function.
The promise resolves with the number of calls made once the last call has
finished (including its promise). If the callback throws or its promise
rejects, the repetitions stop and the promise rejects with that error; if
`signal` aborts, it rejects with the signal's reason. `cancel` stops the
repetitions and resolves the promise right away with the number of calls
made so far, counting a call still in progress. After `cancel` or an abort,
nothing the current call does changes the result: a promise it returned is
not awaited and is ignored even if it rejects, and an error it throws
afterwards is ignored.

##### cancel

> **cancel**: () => `void`

Stops the repetitions and resolves the promise with the number of calls made so far.

###### Returns

`void`

##### promise

> **promise**: `Promise`\<`number`\>

Resolves with the number of calls made once the last call has finished,
or rejects with the callback's error or the signal's reason.

#### Remarks

The first call happens `ms` after `fixedRepeater` is called, and each
following call starts `ms` after the previous one started. A call that takes
longer than `ms` delays the next one, which then starts as soon as it
finishes. If the callback returns a promise or another thenable (an object
with a `then` method), the call finishes when that promise settles, so calls
never overlap. If a callback promise never settles, the repeater waits
forever; call `cancel` or abort the signal to stop it.

If `signal` aborts, the repetitions stop and the promise rejects right away
with the signal's reason, or with an Error named "AbortError" and the
message "This operation was aborted" if the signal has no reason, even while
a callback promise is pending. If the signal is already aborted, the
callback is never called and the promise is rejected from the start.
`cancel` resolves the promise with the number of calls made instead.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed.

#### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
- `callback must be a function`: `callback` is not a function.
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number.
- `times must be a positive integer (at most 9007199254740991)`: `times` is not a number.
- `signal must be an AbortSignal if defined`: `signal` is defined but is not an abort signal.

#### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.
- `times must be a positive integer (at most 9007199254740991)`: `times` is `0`, negative, a fraction, `NaN`, `Infinity` or above 9007199254740991.

#### See

 - [examples/delay/fixedRepeater.ts](https://github.com/thainanluiz/TSSuper/blob/main/examples/delay/fixedRepeater.ts)
 - [examples/delay/fixedRepeaterAsync.ts](https://github.com/thainanluiz/TSSuper/blob/main/examples/delay/fixedRepeaterAsync.ts), with an async callback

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

A promise that resolves with undefined after `ms`, or rejects with
the signal's reason if `signal` aborts first.

#### Remarks

The promise resolves with undefined after `ms`. If `signal` aborts during
the wait, the timer is cleared and the promise rejects right away with the
signal's reason, or with an Error named "AbortError" and the message "This
operation was aborted" if the signal has no reason. If the signal is already
aborted, `sleep` doesn't throw: it returns a promise that is already
rejected, without starting a timer. To end a wait with `cancel`, stop it at
`breakAt` or get the elapsed time, use `fixedDelay`.

Invalid input throws on the call, never through the promise: a `TypeError`
for a value of the wrong type and a `RangeError` for a value of the right
type that is not allowed.

#### Throws

`TypeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is not a number.
- `options must be an object if defined`: `options` is `null`, a primitive, an array or a function.
- `signal must be an AbortSignal if defined`: `options.signal` is defined but is not an abort signal.

#### Throws

`RangeError`
- `ms must be a positive number (at most 2147483647)`: `ms` is `0`, negative, `NaN`, `Infinity` or above 2147483647.

#### See

[examples/delay/sleep.ts](https://github.com/thainanluiz/TSSuper/blob/main/examples/delay/sleep.ts)

#### Since

0.2.0

## Type Aliases

### FixedDelayProps

> **FixedDelayProps** = `object`

The props of [fixedDelay](#fixeddelay).

#### Since

0.0.10

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-breakat"></a> `breakAt?` | `number` | Optional time in milliseconds after which the delay resolves early (positive, at most 2147483647). A value of `ms` or more has no effect. |
| <a id="property-ms"></a> `ms` | `number` | Delay in milliseconds (positive, at most 2147483647). |
| <a id="property-returnelapsed"></a> `returnElapsed?` | `boolean` | If true, the promise resolves with the elapsed time in milliseconds. |
| <a id="property-signal"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts during the delay, the timers are cleared and the promise rejects with the signal's reason, even if `returnElapsed` is true; when it is already aborted, the promise is rejected from the start. `cancel` resolves the promise instead. **Since** 0.2.0 |

***

### FixedRepeaterProps

> **FixedRepeaterProps** = `object`

The props of [fixedRepeater](#fixedrepeater).

#### Since

0.0.12

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-callback"></a> `callback` | () => `unknown` | Function called on every repetition. It can be async: if it returns a promise or another thenable (an object with a `then` method), the next call starts `ms` after this one started or as soon as that promise settles, whichever is later, so calls never overlap. If the callback throws or its promise rejects, the repetitions stop and the returned promise rejects with that error. |
| <a id="property-ms-1"></a> `ms` | `number` | Time in milliseconds from the start of one call to the start of the next (positive, at most 2147483647). The first call happens `ms` after `fixedRepeater` is called. A call that takes longer than `ms`, including its promise, delays the next one until it finishes. |
| <a id="property-signal-1"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts, the repetitions stop and the promise rejects right away with the signal's reason, even while a callback promise is pending, which is then ignored; when it is already aborted, the callback is never called and the promise is rejected from the start. `cancel` resolves the promise with the number of calls made instead. **Since** 0.2.0 |
| <a id="property-times"></a> `times` | `number` | Number of times the callback is called (positive integer, at most 9007199254740991). |

***

### SleepOptions

> **SleepOptions** = `object`

The options of [sleep](#sleep).

#### Since

0.2.0

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-signal-2"></a> `signal?` | [`AbortSignalLike`](#abortsignallike) | Optional abort signal, such as `controller.signal`. When it aborts during the wait, the timer is cleared and the promise rejects with the signal's reason; when it is already aborted, the promise is rejected from the start. `undefined` is the same as omitting it. |

## Interfaces

### AbortSignalLike

The part of the standard `AbortSignal` that TSSuper uses. The `AbortSignal`
of browsers, Node.js, Deno and Bun fits it, however it was made
(`controller.signal`, `AbortSignal.timeout()`, `AbortSignal.any()`), and so
does a polyfill or a test double with these members.

TSSuper declares this type instead of using the global `AbortSignal`, so its
type declarations compile without the DOM or the Node.js typings.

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
