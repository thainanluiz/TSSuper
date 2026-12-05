# API reference

<!-- #region intro -->

TSSuper has four modules, `math`, `delay`, `async` and `is`. This page explains how to import them and the conventions every function follows, and lists the functions and types of each module. The reference of each module, with every parameter, limit, default, error message and edge case, is generated from the documentation comments in the source code: [`math`](docs/api/math.md), [`delay`](docs/api/delay.md), [`async`](docs/api/async.md) and [`is`](docs/api/is.md). Editors show the same documentation when you hover over a function or a type. For the changes from 0.0.12, see the [migration guide](docs/migration/0.1.0.md).

<!-- #endregion intro -->

## Contents

- [Importing](#importing)
- [Conventions](#conventions)
  - [Stopping early with a signal](#stopping-early-with-a-signal)
- [`math`](#math)
  - [Random numbers](#random-numbers): [Choosing a random function](#choosing-a-random-function), [`math.randomInt`](#mathrandomint), [`math.randomFloat`](#mathrandomfloat), [`math.secureRandomInt`](#mathsecurerandomint)
  - [Rounding and limits](#rounding-and-limits): [`math.round`](#mathround), [`math.clamp`](#mathclamp)
  - [Statistics](#statistics): [Choosing between decimal and binary](#choosing-between-decimal-and-binary), [`math.sumDecimal`](#mathsumdecimal), [`math.meanDecimal`](#mathmeandecimal), [`math.medianDecimal`](#mathmediandecimal), [`math.sumBinary`](#mathsumbinary), [`math.meanBinary`](#mathmeanbinary), [`math.medianBinary`](#mathmedianbinary)
  - [Types: `math.RandomIntProps`, `math.RandomFloatProps`, `math.SecureRandomIntProps`, `math.RoundOptions`, `math.ClampOptions`](#math-types)
  - [Deprecated](#deprecated): [`math.formatNumber`](#mathformatnumber)
  - [Removed in 0.3.0](#removed-in-030): [`math.sum`](#mathsum), [`math.mean`](#mathmean), [`math.median`](#mathmedian)
- [`delay`](#delay)
  - [Stopping early: `cancel()` and `signal`](#stopping-early-cancel-and-signal)
  - [`delay.sleep`](#delaysleep)
  - [`delay.fixedDelay`](#delayfixeddelay)
  - [`delay.fixedRepeater`](#delayfixedrepeater)
  - [Types: `delay.SleepOptions`, `delay.FixedDelayProps`, `delay.FixedRepeaterProps`, `delay.AbortSignalLike`](#delay-types)
- [`async`](#async)
  - [Choosing between `delay` and `async`](#choosing-between-delay-and-async)
  - [Retrying and timing out](#retrying-and-timing-out): [`async.retry`](#asyncretry), [`async.timeout`](#asynctimeout)
  - [Limiting how often a function runs](#limiting-how-often-a-function-runs): [Choosing between debounce and throttle](#choosing-between-debounce-and-throttle), [Leading and trailing calls](#leading-and-trailing-calls), [Errors in a delayed call](#errors-in-a-delayed-call), [`async.debounce`](#asyncdebounce), [`async.throttle`](#asyncthrottle), [Coming from lodash](#coming-from-lodash)
  - [Concurrency](#concurrency): [`async.mapLimit`](#asyncmaplimit)
  - [Types: `async.RetryOptions`, `async.RetryContext`, `async.TimeoutProps`, `async.DebounceProps`, `async.ThrottleProps`, `async.DebouncedFunction`, `async.ThrottledFunction`, `async.MapLimitProps`, `async.TaskSignal`, `async.AbortSignalLike`](#async-types)
- [`is`](#is)
  - [Type guards and `assert`](#type-guards-and-assert)
  - [Choosing between a guard and `typeof`, `Array.isArray` or `instanceof`](#choosing-between-a-guard-and-typeof-arrayisarray-or-instanceof)
  - [Missing values](#missing-values): [`is.isDefined`](#isisdefined), [`is.isNonNullable`](#isisnonnullable)
  - [Arrays and objects](#arrays-and-objects): [`is.isArray`](#isisarray), [`is.isPlainObject`](#isisplainobject)
  - [Assertions](#assertions): [`is.assert`](#isassert)

<!-- #region sections -->

## Importing

Each module can be imported in two ways, with ES modules, CommonJS and TypeScript.

From its subpath, which exports the module's functions and types by name (added in 0.2.0):

```ts
// ES modules and TypeScript
import { randomInt, round, type RandomIntProps } from "@thainanluiz/tssuper/math";
import { fixedDelay, fixedRepeater, sleep, type FixedDelayProps } from "@thainanluiz/tssuper/delay";
import { retry, type RetryOptions } from "@thainanluiz/tssuper/async";
import { isPlainObject, assert } from "@thainanluiz/tssuper/is";

// CommonJS
const { randomInt, round } = require("@thainanluiz/tssuper/math");
const { fixedDelay, fixedRepeater, sleep } = require("@thainanluiz/tssuper/delay");
const { retry } = require("@thainanluiz/tssuper/async");
const { isPlainObject, assert } = require("@thainanluiz/tssuper/is");
```

From the package root, which exports each module as a namespace:

```ts
// ES modules and TypeScript
import { math, delay, async, is } from "@thainanluiz/tssuper";

// CommonJS
const { math, delay, async, is } = require("@thainanluiz/tssuper");
```

`async` is a valid name for an import or a variable, but `async.retry(...)` next to the `async` keyword is easy to misread. Code examples in these docs import the functions of `async` by name from its subpath.

Both ways give the same functions and types: `math.randomInt` from the root is the same function as `randomInt` from `@thainanluiz/tssuper/math`, and `math.RandomIntProps` is the same type as `RandomIntProps`. Importing from both in one project doesn't duplicate any code. This page names each function by its namespace, as in `math.randomInt`.

**Which one to use.** In code that a bundler packs for the browser, prefer the subpaths: with any bundler, the bundle keeps only the functions you import. Measured with esbuild, one function takes from 56 bytes (`is.isDefined`) to 2.4 KB minified (up to 1.2 KB gzipped), and Rollup reduces a `sleep` call without options to 0.26 KB. From the root, Rollup also keeps only the functions you use, but esbuild keeps every function of each module you use: 8.9 KB minified for `math`, 3.0 KB for `delay` and 6.5 KB for `async` (3.3, 1.2 and 2.2 KB gzipped), and 0.8 KB for `is`. Where bundle size doesn't matter, such as in Node.js, the two are equivalent: choose the style you prefer.

Notes:

- TypeScript finds the types of the subpaths with every `moduleResolution` setting, including the legacy `node` (`node10`).
- The subpaths need a tool that reads the `exports` field of `package.json`, as Node.js, Deno, Bun and current bundlers do. With a tool that ignores it, such as webpack 4, import from the root.
- With ES modules, `math`, `delay`, `async` and `is` are module namespace objects, like the result of `import * as math from "..."`: they have no prototype and can't be extended. Use `Object.hasOwn(math, "randomInt")` or `"randomInt" in math` instead of `math.hasOwnProperty("randomInt")`. With CommonJS, they are plain objects.

## Conventions

These rules apply to every function:

- **Arguments.** A function takes a single object argument, its props. The exception, from 0.2.0 on, is a new function whose only required input is a single value, such as `delay.sleep(ms, options?)` or `math.clamp(value, options?)`: it takes that value as its first argument, followed by an optional options object. Functions added earlier, such as `delay.fixedDelay`, keep their props object. The guards of `is` take only the value, and `is.assert(value, message?)` takes a message after it instead of an options object, as `assert` does everywhere else. Any object is accepted as props or options, including class instances (properties can be getters) and objects without a prototype; `null`, primitives, arrays and functions are not. Unknown properties are ignored.
- **Validation on the call.** The input is checked when the function is called, before any timer starts, in this order: the argument first (for a function that takes a value and options, such as `delay.sleep`, the value, then the options object), then each property in the order its type declares it, which is the order of the property tables in the reference, with its type checked before its value, and relations between properties, such as `min` greater than `max`, last. The first failure is thrown. The functions of `delay` and `async` throw on the call; their promise never rejects because of invalid input. `async.debounce` and `async.throttle` check their props when they create a function; the function they return passes its arguments on to `callback` without checking them. The one exception is a value returned by a function you pass, which can only be checked once it is returned, such as the wait returned by the `delay` function of `async.retry`: an invalid one rejects the promise with a `TypeError` or a `RangeError`.
- **Guards accept any value.** The guards of `is` take one value of any type and return `true` or `false`. No value is invalid for them, and they never throw, not even for a revoked proxy, which makes `Array.isArray` throw. `is.assert` checks only its `message`.
- **Two error classes.** A `TypeError` means a value has the wrong type, such as a string instead of a number, `null`, or a missing required property. A `RangeError` means the type is right but the value is not allowed, such as a number out of range, `NaN`, or a fraction where an integer is required. A message that describes both requirements is used with both classes: `delay.fixedDelay({ ms: "1000" })` throws a `TypeError` and `delay.fixedDelay({ ms: -1 })` throws a `RangeError`, with the same message. Both classes extend `Error`.
- **Errors that aren't about the input.** They come only after the input is validated, so invalid input always gives a `TypeError` or a `RangeError`. A function that returns a promise rejects it with them; the others throw them. They come from five places:
  - **The runtime.** A runtime without an API the function needs, such as `crypto.getRandomValues()` for `math.secureRandomInt`, gives a plain `Error`.
  - **A time limit.** When `async.timeout` runs out of time, it rejects with an `Error` named `TimeoutError`. Check it by its `name`: `error.name === "TimeoutError"` also matches the `DOMException` of `AbortSignal.timeout()`.
  - **The signal.** Aborting it rejects the promise with its reason (see [Stopping early with a signal](#stopping-early-with-a-signal)).
  - **A failed assertion.** When its value is falsy, `is.assert` throws an `Error` named `AssertionError`, with your message or `Assertion failed`. Check it by its `name`, as for the `TimeoutError`.
  - **Your own code.** An error thrown by a function you pass, or a rejection of the promise it returns, is passed on as it came, never wrapped. `async.retry` passes on the error of the last call, and `async.mapLimit` the first error. `async.debounce` and `async.throttle` pass on the error of a call that runs at once, but a delayed call runs from a timer and has nowhere to pass its error on: see [Errors in a delayed call](#errors-in-a-delayed-call).
- **Exact messages.** The class and the text of every error message are part of the public API (see the [versioning policy](docs/versioning.md)), and so are the `name` and the message of an error that isn't about the input, and which error is passed on. The reference lists them for each function, grouped by class, with the condition that throws each one.
- **Optional means omitted or `undefined`.** An optional property that is absent or set to `undefined` takes its default. `null` is a value of the wrong type.

### Stopping early with a signal

Every function of `delay` and `async` accepts an optional `signal`, such as the `signal` of an `AbortController`, to stop it early. The rules are the same in both modules, except for `async.debounce` and `async.throttle`, which return a function instead of a promise (see the end of this section):

- **The promise rejects with the reason.** When the signal aborts, the pending timers are cleared and the promise rejects with `signal.reason`, whatever it is: the value passed to `controller.abort(reason)`, a `DOMException` named `AbortError` after `controller.abort()` without an argument, or a `DOMException` named `TimeoutError` for `AbortSignal.timeout(ms)`. If `signal.reason` is `undefined`, as in some old runtimes and polyfills, the promise rejects with an `Error` named `AbortError` and the message `This operation was aborted`.
- **An already aborted signal.** The function doesn't throw: it returns a promise that is already rejected with the reason, without starting any timer or calling any function you passed.
- **The work gets its own signal.** `async.retry`, `async.timeout` and `async.mapLimit` pass a signal to the function you give them, as in `retry((attempt, signal) => fetch(url, { signal }))`. It aborts with the same reason when your signal aborts, in `async.timeout` also when the time runs out, with the `TimeoutError` as its reason, and in `async.mapLimit` also when a call fails, with its error. Passing it on stops the work in progress, not only the wait for it.
- **Once settled, nothing changes.** Aborting after the promise has settled does nothing.
- **No leftover listener.** The function adds one `abort` listener to the signal and removes it when the work ends, however it ends, so one long-lived signal can be passed to any number of calls.
- **Any abort signal.** The signal is checked by its shape, not its class: any object with a boolean `aborted` and `addEventListener` and `removeEventListener` methods is accepted, such as the `AbortSignal` of browsers, Node.js, Deno and Bun or a polyfill. Its type is `AbortSignalLike`, which `delay` and `async` both export, with the same shape.
- **Handle the rejection.** In Node.js, a rejected promise that nothing handles crashes the process by default. If you start work without awaiting it and its signal may abort, add a `.catch`.

`async.debounce` and `async.throttle` return a function, not a promise, and of the rules above only "Any abort signal" applies to them. Aborting the signal drops the waiting call without running it and turns the function off for good: calling it, `flush()` and `cancel()` do nothing, and `pending()` returns `false`. `callback` gets no signal, only the `this` and the arguments of a call. With a signal that is already aborted, they don't throw: they return a function that never runs `callback`. Each function adds one `abort` listener when it is created and removes it only when the signal aborts. Until then, the listener keeps the function and its waiting call in memory, so functions created on a long-lived signal add up listeners.

`delay.fixedDelay` and `delay.fixedRepeater` can also be stopped with `cancel()`, which resolves the promise instead of rejecting it: see [Stopping early: `cancel()` and `signal`](#stopping-early-cancel-and-signal).

## `math`

Import it from the root as `math`, or import its functions and types by name from `@thainanluiz/tssuper/math` (see [Importing](#importing)). Reference: [`docs/api/math.md`](docs/api/math.md).

### Random numbers

#### Choosing a random function

- **`math.randomInt` and `math.randomFloat`** use `Math.random()`. `randomInt` returns an integer from `min` to `max`, both included, and `randomFloat` a number from `min` up to, but not including, `max`, as `Math.random()` does from 0 to 1. Use them where nobody gains anything by predicting the result: games, simulations, sampling, retry jitter, test data. The language doesn't require `Math.random()` to be unpredictable, so don't use them where someone could.
- **`math.secureRandomInt`** takes the same props as `randomInt` and returns an integer from the same range, drawn from `crypto.getRandomValues()`, the runtime's cryptographically secure random number generator, with every integer equally likely. Use it where someone could gain by predicting the result, such as drawing the winner of a raffle or picking a 6-digit verification code. Its randomness is as good as the runtime's generator: TSSuper adds none of its own.
- **Tokens, session IDs and keys** need more than one integer: a result of `secureRandomInt` has at most 53 bits of randomness, too few for them. Use `crypto.randomUUID()`, which has 122 random bits, or fill a byte array of 16 bytes or more with `crypto.getRandomValues()`.

#### `math.randomInt`

Returns a random integer between `min` and `max`, both inclusive. It uses `Math.random()`, so it is not suitable for values that must be hard to predict: for those, use [`math.secureRandomInt`](#mathsecurerandomint) (see [Choosing a random function](#choosing-a-random-function)).

Reference: [`randomInt`](docs/api/math.md#randomint). Examples, from the basic use to the advanced ones: [`examples/math/randomInt/`](examples/math/randomInt/).

#### `math.randomFloat`

Returns a random number from `min` up to, but not including, `max`: from 0 to 1 by default, so `math.randomFloat()` gives a number in the same range as `Math.random()`. It uses `Math.random()` too, so it is not for security-sensitive values either.

Reference: [`randomFloat`](docs/api/math.md#randomfloat). Examples, from the basic use to the advanced ones: [`examples/math/randomFloat/`](examples/math/randomFloat/).

#### `math.secureRandomInt`

Returns a random integer between `min` and `max`, both inclusive, like `math.randomInt`, with the same props, defaults and error messages for invalid input, but drawn from `crypto.getRandomValues()` instead of `Math.random()`, and with every integer in the range equally likely. It reads `crypto` from `globalThis` each time it is called; a runtime without `crypto.getRandomValues()` makes it throw an `Error` (see [Conventions](#conventions)).

Reference: [`secureRandomInt`](docs/api/math.md#securerandomint). Examples, from the basic use to the advanced ones: [`examples/math/secureRandomInt/`](examples/math/secureRandomInt/).

### Rounding and limits

#### `math.round`

Rounds a number to a given number of decimal places, 0 by default. Halves are rounded away from zero, so `-2.5` becomes `-3`, where `Math.round` gives `-2`. Rounding is based on the decimal value of the number rather than its binary value, so `1.005` with 2 decimal places becomes `1.01`.

Reference: [`round`](docs/api/math.md#round). Examples, from the basic use to the advanced ones: [`examples/math/round/`](examples/math/round/).

#### `math.clamp`

Limits a number to a range: returns `min` if the number is below it, `max` if it is above it, and the number itself otherwise. Both bounds are optional, so it can limit one side only, as in `math.clamp(value, { min: 0 })`.

Reference: [`clamp`](docs/api/math.md#clamp). Examples, from the basic use to the advanced ones: [`examples/math/clamp/`](examples/math/clamp/).

### Statistics

#### Choosing between decimal and binary

JavaScript stores numbers in binary, and most decimal fractions have no exact binary value: `0.1` is stored as `0.1000000000000000055…`. So adding numbers asks a question first: which values to add, the decimal ones you see, or the binary ones that are stored?

- **`math.sumDecimal`, `math.meanDecimal` and `math.medianDecimal`** compute with the decimal value of each number, as JavaScript prints it, the way `math.round` reads it, and round the exact result once: `math.sumDecimal([0.1, 0.2])` is `0.3`, `math.sumDecimal([10.2, 5.6, 3.3])` is `19.1`, and `math.medianDecimal([0.1, 0.2])` is `0.15`. Use them for values that people type, read or copy in decimal: prices, grades, measurements, amounts from a form or a CSV file.
- **`math.sumBinary`, `math.meanBinary` and `math.medianBinary`** compute with the stored binary values, exactly, and round the result once, as the standard `Math.sumPrecise` does for a sum. Use them for values that come from calculations, such as scientific or statistical data, where the stored value is the value. They lose nothing, even with numbers of very different sizes: `math.sumBinary([1e16, 1, -1e16])` is `1`, where adding the numbers one by one gives `0`. With values typed in decimal, they keep the tiny errors of binary: `math.sumBinary([0.1, 0.2])` is `0.30000000000000004`.
- **What decimal can't fix.** `math.sumDecimal`, `math.meanDecimal` and `math.medianDecimal` read each number as JavaScript prints it. A number that is already off when it arrives, because it came from a calculation, stays off: `1.1 * 3` is `3.3000000000000003`, so `math.sumDecimal([1.1 * 3, 0.1])` is `3.4000000000000004`. Round such values with `math.round` first, or keep the values as they were typed.
- **Money.** Keep amounts in integer cents (`1999` for 19.99) and add integers, which every sum adds exactly, or round the result to cents with [`math.round`](#mathround). `math.sumDecimal` gives the expected total of amounts typed in decimal, but integer cents also hold after multiplications, discounts and taxes.

#### `math.sumDecimal`

Returns the sum of an array of numbers, each read by its decimal value, as JavaScript prints it, added exactly and rounded once: `math.sumDecimal([10.2, 5.6, 3.3])` is `19.1`, where `math.sumBinary`, and adding the numbers with `+`, give `19.099999999999998`. A value that arrives already off from a calculation stays off (see above). An empty array sums to `0`. It replaces `math.sum` for values typed in decimal.

Reference: [`sumDecimal`](docs/api/math.md#sumdecimal). Examples, from the basic use to the advanced ones: [`examples/math/sumDecimal/`](examples/math/sumDecimal/).

#### `math.meanDecimal`

Returns the arithmetic mean of an array of numbers, each read by its decimal value, as JavaScript prints it, rounded once: `math.meanDecimal([7.1, 8.2])` is `7.65`, where `math.meanBinary` gives `7.6499999999999995`. An empty array has no mean and throws a `RangeError`. It replaces `math.mean` for values typed in decimal.

Reference: [`meanDecimal`](docs/api/math.md#meandecimal). Examples, from the basic use to the advanced ones: [`examples/math/meanDecimal/`](examples/math/meanDecimal/).

#### `math.medianDecimal`

Returns the middle value of an array of numbers, in numeric order, unchanged, or, when the array has an even length, the midpoint of the decimal values of the two in the middle, as JavaScript prints them, rounded once: `math.medianDecimal([0.1, 0.2])` is `0.15`, where `math.medianBinary` gives `0.15000000000000002`. With an odd length, it gives the same result as `math.medianBinary`. It sorts a copy, so the array passed in doesn't change. An empty array has no median and throws a `RangeError`. It replaces `math.median` for values typed in decimal.

Reference: [`medianDecimal`](docs/api/math.md#mediandecimal). Examples, from the basic use to the advanced ones: [`examples/math/medianDecimal/`](examples/math/medianDecimal/).

#### `math.sumBinary`

Returns the sum of an array of numbers: the exact sum of their stored binary values, rounded once, as `Math.sumPrecise` does. With computed values, it loses nothing: the six probabilities of a die, `1 / 6` each, add up to `1`, where adding them one by one gives `0.9999999999999999`. An empty array sums to `0`. It replaces `math.sum`, with the same results.

Reference: [`sumBinary`](docs/api/math.md#sumbinary). Examples, from the basic use to the advanced ones: [`examples/math/sumBinary/`](examples/math/sumBinary/).

#### `math.meanBinary`

Returns the arithmetic mean of an array of numbers: the exact mean of their stored binary values, rounded once. The mean of finite numbers is always finite: `math.meanBinary([1e308, 1e308])` is `1e308`, where adding and dividing gives `Infinity`. An empty array has no mean and throws a `RangeError`. It replaces `math.mean`, with the same results.

Reference: [`meanBinary`](docs/api/math.md#meanbinary). Examples, from the basic use to the advanced ones: [`examples/math/meanBinary/`](examples/math/meanBinary/).

#### `math.medianBinary`

Returns the middle value of an array of numbers, in numeric order, unchanged, or, when the array has an even length, the exact midpoint of the two stored values in the middle, rounded once. It sorts a copy, so the array passed in doesn't change. An empty array has no median and throws a `RangeError`. It replaces `math.median`, with the same results.

Reference: [`medianBinary`](docs/api/math.md#medianbinary). Examples, from the basic use to the advanced ones: [`examples/math/medianBinary/`](examples/math/medianBinary/).

All six take the same input: an array whose elements are all finite numbers. The error for an invalid element gives its index. They take only arrays, so spread a `Set`, the values of a `Map` or a typed array into one first, as in `math.sumDecimal([...set])`.

<a id="math-types"></a>

### Types: `math.RandomIntProps`, `math.RandomFloatProps`, `math.SecureRandomIntProps`, `math.RoundOptions`, `math.ClampOptions`

[`RandomIntProps`](docs/api/math.md#randomintprops), [`RandomFloatProps`](docs/api/math.md#randomfloatprops) and [`SecureRandomIntProps`](docs/api/math.md#securerandomintprops) are the types of the props of `randomInt`, `randomFloat` and `secureRandomInt`, and [`RoundOptions`](docs/api/math.md#roundoptions) and [`ClampOptions`](docs/api/math.md#clampoptions) are the types of the options of `round` and `clamp`. All five are exported as types of the `math` namespace, and by name from `@thainanluiz/tssuper/math`.

### Deprecated

A deprecated function still works as documented, with the same results and error messages, until a breaking release removes it. The [deprecation policy](docs/versioning.md#deprecation) explains the rules.

#### `math.formatNumber`

**Deprecated** since 0.2.1. Use [`math.round`](#mathround), which rounds the same way and takes the number directly: `math.formatNumber({ number, decimalPlaces })` returns the same result as `math.round(number, { decimalPlaces })` for every input `formatNumber` accepts. The error messages of the two functions differ. The type of its props, [`math.FormatNumberProps`](docs/api/math.md#formatnumberprops), is deprecated with it. Neither will be removed before 1.0.0.

Reference: [`formatNumber`](docs/api/math.md#formatnumber). Example of moving to `math.round`: [`examples/math/round/06-replace-format-number.ts`](examples/math/round/06-replace-format-number.ts).

### Removed in 0.3.0

These three functions were deprecated in 0.2.3 and removed in 0.3.0, a breaking release. Each was replaced by two functions that say which values they compute with: a decimal one, for values that people type, and a binary one, with the same results as the function it replaces. [Choosing between decimal and binary](#choosing-between-decimal-and-binary) explains which one to use, and the [changelog](CHANGELOG.md) lists the change.

#### `math.sum`

**Removed** in 0.3.0. Use [`math.sumDecimal`](#mathsumdecimal) for values typed in decimal, or [`math.sumBinary`](#mathsumbinary) for the same results as `math.sum`.

#### `math.mean`

**Removed** in 0.3.0. Use [`math.meanDecimal`](#mathmeandecimal) for values typed in decimal, or [`math.meanBinary`](#mathmeanbinary) for the same results as `math.mean`.

#### `math.median`

**Removed** in 0.3.0. Use [`math.medianDecimal`](#mathmediandecimal) for values typed in decimal, or [`math.medianBinary`](#mathmedianbinary) for the same results as `math.median`.

## `delay`

Import it from the root as `delay`, or import its functions and types by name from `@thainanluiz/tssuper/delay` (see [Importing](#importing)). Reference: [`docs/api/delay.md`](docs/api/delay.md).

### Stopping early: `cancel()` and `signal`

Every function in `delay` accepts an optional `signal`, such as the `signal` of an `AbortController`, and `fixedDelay` and `fixedRepeater` also return a `cancel` function. `cancel()` resolves the promise, as if the work had ended, while aborting the signal rejects it with the signal's reason, as `fetch` does. The [reference](docs/api/delay.md#stopping-early-cancel-and-signal) compares the two, and [Stopping early with a signal](#stopping-early-with-a-signal) has the rules for the signal.

### `delay.sleep`

Waits a number of milliseconds and returns a promise, which rejects with the signal's reason if `signal` aborts first.

Reference: [`sleep`](docs/api/delay.md#sleep). Examples, from the basic use to the advanced ones: [`examples/delay/sleep/`](examples/delay/sleep/).

### `delay.fixedDelay`

Waits `ms` milliseconds, or `breakAt` milliseconds if that is shorter, or until `cancel()` is called or `signal` aborts, and returns `{ promise, cancel }`. The promise can resolve with the elapsed time.

Reference: [`fixedDelay`](docs/api/delay.md#fixeddelay). Examples, from the basic use to the advanced ones: [`examples/delay/fixedDelay/`](examples/delay/fixedDelay/).

### `delay.fixedRepeater`

Calls a function a fixed number of times at a fixed interval, waiting for async callbacks so calls never overlap, and returns `{ promise, cancel }`. The promise resolves with the number of calls made.

Reference: [`fixedRepeater`](docs/api/delay.md#fixedrepeater). Examples, from the basic use to the advanced ones: [`examples/delay/fixedRepeater/`](examples/delay/fixedRepeater/), with an async callback in [`03-check-until-done.ts`](examples/delay/fixedRepeater/03-check-until-done.ts).

<a id="delay-types"></a>

### Types: `delay.SleepOptions`, `delay.FixedDelayProps`, `delay.FixedRepeaterProps`, `delay.AbortSignalLike`

[`SleepOptions`](docs/api/delay.md#sleepoptions), [`FixedDelayProps`](docs/api/delay.md#fixeddelayprops) and [`FixedRepeaterProps`](docs/api/delay.md#fixedrepeaterprops) are the options and props of the three functions. [`AbortSignalLike`](docs/api/delay.md#abortsignallike) is the type of `signal`: the part of the standard `AbortSignal` that TSSuper uses, so code that uses it needs neither the DOM nor the Node.js typings. All four are exported as types of the `delay` namespace, and by name from `@thainanluiz/tssuper/delay`.

## `async`

Import its functions and types by name from `@thainanluiz/tssuper/async`, or use it from the root as `async` (see [Importing](#importing)). Reference: [`docs/api/async.md`](docs/api/async.md).

### Choosing between `delay` and `async`

- **Repeating versus retrying.** `delay.fixedRepeater` calls a function a fixed number of times at a fixed rhythm, whatever each call returns, as in polling or a countdown, and a call that fails stops it. `async.retry` calls a function again only after it fails, until a call succeeds or the attempts run out, as with a request that fails now and then.
- **A loop with `delay.sleep`.** Trying something, waiting with `delay.sleep` and trying again is what `async.retry` does, with the limit on calls, the error of the last call and the signal handled for you.
- **Waiting versus limiting.** `delay.sleep(ms)` waits for a time. `async.timeout({ task, ms })` gives other work a time limit: it rejects with a `TimeoutError` if the work takes longer, and aborts the signal it gave the work, so that the work stops too.
- **Many tasks at once.** `async.mapLimit` runs a function over a list with at most `concurrency` calls at a time. It has no counterpart in `delay`. Unlike `Promise.all(items.map(callback))`, which starts every call at once and keeps running them after one fails, it never runs more than `concurrency` calls and starts no new one after the first failure.
- **Calls you don't control.** `async.debounce` and `async.throttle` make a function run less often when something else calls it many times, such as typing or scrolling. `delay.fixedRepeater` is the opposite: it decides itself when to call your function.

### Retrying and timing out

`async.retry` and `async.timeout` combine: each attempt of `retry` can have its own time limit, as in `retry(() => timeout({ task: (signal) => fetch(url, { signal }), ms: 5000 }), { attempts: 3 })`. `fetch` resolves even on an HTTP error, such as a 500, so throw when `response.ok` is `false` for `retry` to try again, as the [reference](docs/api/async.md#retry) shows. To stop the whole thing with a signal of your own, pass it to `retry`, and pass the signal that `retry` gives each attempt on to `timeout`. The example [`retry/06-with-timeout-and-abort.ts`](examples/async/retry/06-with-timeout-and-abort.ts) shows both, and [`retry/05-backoff-with-jitter.ts`](examples/async/retry/05-backoff-with-jitter.ts) shows exponential backoff with the `delay` function of `retry`.

#### `async.retry`

Calls a function until it succeeds, up to `attempts` calls in total, 3 by default, waiting `delay` milliseconds after each failure, and returns a promise of its result. The function receives the number of the call, starting at 1, and a signal to pass on to the work it starts. If every call fails, or `shouldRetry` says another call won't help, the promise rejects with the error of the last call, as it came. For exponential backoff, `delay` can be a function: the reference shows how.

Reference: [`retry`](docs/api/async.md#retry). Examples, from the basic use to the advanced ones: [`examples/async/retry/`](examples/async/retry/).

#### `async.timeout`

Runs a task with a time limit and returns a promise of its result, which rejects with an `Error` named `TimeoutError` if the task takes longer than `ms` milliseconds. The task is a function that receives a signal, which aborts when the time runs out: pass it on, as in `fetch(url, { signal })`, so that the work stops too. For a promise you already have, pass `task: () => promise`: `timeout` then stops waiting for it when the time runs out, but the work goes on.

Reference: [`timeout`](docs/api/async.md#timeout). Examples, from the basic use to the advanced ones: [`examples/async/timeout/`](examples/async/timeout/).

### Limiting how often a function runs

Some code is called far more often than it needs to run: a search box calls it on every key, a scroll event dozens of times a second, a button on every click. `async.debounce` and `async.throttle` wrap such a function, `callback`, in a new function to call instead, which runs `callback` less often. The new function takes the same arguments and `this` as `callback`, so TypeScript checks the calls, and returns `undefined`: what `callback` returns is ignored.

#### Choosing between debounce and throttle

- **`debounce` waits for a pause.** It runs `callback` once the calls stop for `ms` milliseconds, with the arguments of the last call. Use it when only the final state matters: search as the user types, but only after they stop typing; check a field when the user stops editing it; save a draft when the user pauses.
- **`throttle` runs at a steady rate.** It runs `callback` at most once every `ms` milliseconds while the calls go on: the first call runs at once, the calls that come within the next `ms` wait, and at the end of that time the last of them runs. Use it when the updates matter while they happen: update a progress bar or a "back to top" button while the user scrolls, send the position of the mouse, lay out a page while the window is resized.
- **A button clicked many times.** To act once and ignore the clicks that follow, as with a "Pay" button clicked twice, use `debounce` with `leading: true` and `trailing: false`: the first click runs at once, and the clicks that come before a pause of `ms` are dropped. To act at most once every `ms`, however long the clicking goes on, as with a "Refresh" button, use `throttle` with `trailing: false`.

With `ms` set to 300, calls every 100 ms in two bursts run `callback` at these times:

```text
time      0 . . 3 . . 6 . . 9 . . 12    (× 100 ms)
calls     x x x x x . . . x x
debounce  . . . . . . . ^ . . . . ^     300 ms after the last call of each burst
throttle  ^ . . ^ . . ^ . . ^ . . ^     at once, then every 300 ms while calls wait
```

#### Leading and trailing calls

A call to the new function either runs `callback` at once, inside the call, on the leading edge, or waits: the waiting call runs later, on the trailing edge, with the `this` and the arguments of the last call. Two options choose which:

- **`leading`** runs the first call of a burst at once, inside the call. It is `false` by default in `debounce` and `true` in `throttle`.
- **`trailing`** runs the waiting call at the end. It is `true` by default in both. With `trailing: false`, the calls that come while the function waits are dropped.

With both on, a call that comes alone runs once, at once: the run at the end happens only if another call came in the meantime. `leading` and `trailing` can't both be `false`, since `callback` would never run: that throws a `RangeError`.

The new function has three methods:

- **`cancel()`** drops the waiting call. The next call starts afresh, as the first one did.
- **`flush()`** runs the waiting call now, if there is one.
- **`pending()`** returns `true` when a call is waiting to run, that is, when `flush()` would run `callback`.

Time is measured with `Date.now()`. With the `maxWait` of `debounce`, and in `throttle`, a call that comes after the time is up runs at once, inside the call, so `callback` still runs on time in a long synchronous loop, where no timer can fire. A waiting call keeps a Node.js process running until it runs, as any timer does.

#### Errors in a delayed call

A call that runs at once, on the leading edge or through `flush()`, throws the error of `callback` to the code that called it. A delayed call runs from a timer, so its error has nowhere to go: it becomes an uncaught exception, which stops a Node.js process by default and shows in the console of a browser. A promise returned by `callback` is never awaited, not even on the leading edge, so if it rejects, the rejection is unhandled. Handle errors inside `callback`, with `try`/`catch` or `.catch`, as in [`debounce/05-handle-errors.ts`](examples/async/debounce/05-handle-errors.ts). The state of the function is updated before `callback` runs, so after an error the next call works as usual.

#### `async.debounce`

Returns a function that runs `callback` once the calls stop for `ms` milliseconds: each call starts the wait again, and when `ms` pass without a call, the last call runs. With `leading: true`, the first call of a burst runs at once, and a burst starts when `ms` have passed since the previous call. With `maxWait`, a burst that never stops still runs the waiting call at least every `maxWait` milliseconds: the waiting call runs as soon as `ms` have passed since the last call or `maxWait` since the last run, or since the first call of the burst if none ran yet. `maxWait` can't be less than `ms`. `flush()` runs the waiting call and ends the wait; with `trailing: false`, it drops the waiting call instead.

Reference: [`debounce`](docs/api/async.md#debounce). Examples, from the basic use to the advanced ones: [`examples/async/debounce/`](examples/async/debounce/).

#### `async.throttle`

Returns a function that runs `callback` at most once every `ms` milliseconds. Every run opens a window of `ms`: the calls that come within it wait, and at its end the last of them runs and opens another window. When no call is waiting, the window closes, and the next call runs at once. So a burst that goes on runs `callback` exactly every `ms`, and two runs are never less than `ms` apart, unless `cancel()` starts afresh or `flush()` runs one early. With `leading: false`, the first call opens a window without running, and runs at its end. With `trailing: false`, the calls that come within a window are dropped. `flush()` runs the waiting call, and the next window counts from it; with no call waiting, it does nothing. `throttle` has no `maxWait`.

Reference: [`throttle`](docs/api/async.md#throttle). Examples, from the basic use to the advanced ones: [`examples/async/throttle/`](examples/async/throttle/).

#### Coming from lodash

`async.debounce` and `async.throttle` work like the `debounce` and `throttle` of lodash, with these differences:

- **Props object:** `debounce({ callback, ms })` instead of `debounce(fn, wait)`.
- **No result:** the new function returns `undefined`, not the result of an earlier call.
- **Stricter input:** `ms` is required and must be positive, and a `maxWait` less than `ms`, or `leading` and `trailing` both `false`, throw a `RangeError` instead of being accepted.
- **`flush()` and `pending()`:** `flush()` also clears the timer, and `pending()` tells whether `flush()` would run `callback`.
- **A `signal`** turns the function off.
- **`throttle` has its own rule:** it has no `maxWait`, and never runs twice less than `ms` apart, which the `throttle` of lodash doesn't guarantee.
- **`maxWait` counts from the last run,** so a burst that never stops runs on a steady schedule.

The rest is the same: `debounce` without `maxWait`, `throttle` with `trailing: false`, the `this` and the arguments of the last call, and errors in a delayed call.

### Concurrency

#### `async.mapLimit`

Calls a function for each item of an array, with at most `concurrency` calls running at a time, and returns a promise of the results, in the order of the items. The function receives the item, its index and a signal to pass on to the work it starts. The first call that fails makes the promise reject with its error, no other item starts, and the signal of the calls still running aborts, so their work can stop too.

Reference: [`mapLimit`](docs/api/async.md#maplimit). Examples, from the basic use to the advanced ones: [`examples/async/mapLimit/`](examples/async/mapLimit/).

<a id="async-types"></a>

### Types: `async.RetryOptions`, `async.RetryContext`, `async.TimeoutProps`, `async.DebounceProps`, `async.ThrottleProps`, `async.DebouncedFunction`, `async.ThrottledFunction`, `async.MapLimitProps`, `async.TaskSignal`, `async.AbortSignalLike`

[`RetryOptions`](docs/api/async.md#retryoptions) is the type of the options of `retry`, and [`RetryContext`](docs/api/async.md#retrycontext) the type of the argument of its `delay` function: the number of the call that failed and its error. [`TimeoutProps`](docs/api/async.md#timeoutprops), [`DebounceProps`](docs/api/async.md#debounceprops), [`ThrottleProps`](docs/api/async.md#throttleprops) and [`MapLimitProps`](docs/api/async.md#maplimitprops) are the types of the props of `timeout`, `debounce`, `throttle` and `mapLimit`. [`DebouncedFunction`](docs/api/async.md#debouncedfunction) and [`ThrottledFunction`](docs/api/async.md#throttledfunction) are the types of the functions that `debounce` and `throttle` return, with the same shape. [`TaskSignal`](docs/api/async.md#tasksignal) is the type of the signal that `retry`, `timeout` and `mapLimit` pass to your function: the `AbortSignal` of the DOM or Node.js typings when your project has them, so you can pass it to `fetch` without a cast, and `AbortSignalLike` otherwise. [`AbortSignalLike`](docs/api/async.md#abortsignallike) is the type of the `signal` option, with the same shape as `delay.AbortSignalLike`. All ten are exported as types of the `async` namespace, and by name from `@thainanluiz/tssuper/async`.

## `is`

Type guards, which check a value of unknown type and tell TypeScript what it is, and `assert`, which stops the code when a check fails. Import them by name from `@thainanluiz/tssuper/is`, or use them from the root as `is`, where their names keep the prefix: `is.isDefined`, `is.assert` (see [Importing](#importing)). Reference: [`docs/api/is.md`](docs/api/is.md).

### Type guards and `assert`

TypeScript checks the types of your code, not of the data it receives. A value that comes from outside, such as the result of `JSON.parse`, the data of a message from another window or a value read from storage, is typed `unknown`, or `any`, which turns the checks off, and TypeScript can't tell what it is.

A **type guard** checks such a value while the code runs, returns `true` or `false`, and tells TypeScript what the value is when it returns `true`. Inside `if (isArray(value)) { … }`, `value` is an array; after the block, it is `unknown` again. TypeScript calls this *narrowing*. The return type of a guard says what it narrows to, as in `isArray(value): value is unknown[]`. A guard narrows only to values it returns `true` for, so the type TypeScript gives the value in the `else` branch is right too.

**`assert(value, message?)`** throws when `value` is falsy, and returns nothing otherwise. Its return type, `asserts value`, tells TypeScript that the code after the call runs only when `value` is truthy, so it narrows like an `if`, without the block, by the expression you pass: after `assert(typeof name === "string", "name must be a string")`, `name` is a `string` until the end of the scope.

- **A guard or `assert`?** Use a guard when both answers are normal and the code does something in each case, such as a field that may be missing. Use `assert` when a false answer means a bug, or data the code can't go on with, and an error is the right outcome.
- **`assert` checks truthiness**, as `assert` of Node.js does: `assert(0)` and `assert("")` throw. To check that a count is defined, write `assert(count !== undefined)`.
- **Call `assert` by a declared name.** TypeScript narrows through an assertion function only when every name in the call has a declared type. Calling it by its import, renamed or not, as `is.assert(...)` from the root, or from `import * as` works. Taken out of a namespace, as in `const { assert } = is`, its calls fail to compile with error TS2775; give the variable a type to fix it: `const check: typeof is.assert = is.assert`.
- **A guard checks the value, not what it contains.** `isArray` tells that a value is an array, and its items are still `unknown`. To check an object with several properties, check each one, as in [`assert/02-check-parsed-data.ts`](examples/is/assert/02-check-parsed-data.ts); a schema library checks a whole shape at once.
- **In JavaScript**, the guards are functions that return `true` or `false`, and `assert` throws in the same way. Only the narrowing, which the type checker does, is lost.

### Choosing between a guard and `typeof`, `Array.isArray` or `instanceof`

The module has a guard only where a built-in check gets the answer or the type wrong. Where it doesn't, use the built-in check.

| You might write | What it lets through, or loses | Use instead |
| --- | --- | --- |
| `value !== undefined` | Nothing where you write it. As a callback, `items.filter((item) => item !== undefined)` narrows only from TypeScript 5.5 on | `items.filter(isDefined)` |
| `value != null`, or `value !== null && value !== undefined` | The same | `items.filter(isNonNullable)` |
| `Array.isArray(value)` | Narrows `unknown` to `any[]`, which turns off the checks of the items, and doesn't take a `readonly` array out of a union | `isArray(value)`: `unknown[]`, and the right type in both branches |
| `typeof value === "object" && value !== null` | Arrays, dates, maps, class instances, `Math`: anything that is an object | `isPlainObject(value)`: only objects made by `{}`, `JSON.parse` or `Object.create(null)` |
| `if (!condition) throw new Error(message)` | Nothing: it narrows too | `assert(condition, message)`, the same in one line, with an error named `AssertionError` |

**Why there is no `isString`.** `typeof value === "string"`, `typeof value === "function"`, `value === null` and `value instanceof Date` narrow exactly, also a value of type `unknown`, and from TypeScript 5.5 on also as a callback of `filter`. A guard would only repeat them. The same holds for the other types that `typeof` tells apart. A number has one more question, whether `NaN` and `Infinity` count: `typeof value === "number" && Number.isFinite(value)` narrows to `number` and leaves the `else` branch right, while `Number.isFinite(value)` alone doesn't narrow. An error has its own catch: `value instanceof Error` narrows, but is `false` for an error from another realm, such as an iframe.

### Missing values

- **`isDefined` or `isNonNullable`?** `isDefined` drops only `undefined` and keeps `null`: use it where `null` means something, such as a price set to `null` for a product that isn't on sale. `isNonNullable` drops both.

#### `is.isDefined`

Returns `true` when the value isn't `undefined`; `null` counts as defined. It narrows the type to the same type without `undefined`: `string | null | undefined` becomes `string | null`, and `unknown` becomes `{} | null`. Its main use is as a callback: `items.filter(isDefined)` narrows the array in every version of TypeScript. Where you write the check yourself, `value !== undefined` does the same.

Reference: [`isDefined`](docs/api/is.md#isdefined). Examples, from the basic use to the advanced ones: [`examples/is/isDefined/`](examples/is/isDefined/).

#### `is.isNonNullable`

Returns `true` when the value is neither `null` nor `undefined`. It narrows the type to `NonNullable<T>`: `string | null | undefined` becomes `string`, and `unknown` becomes `{}`. As with `isDefined`, its main use is as a callback, `items.filter(isNonNullable)`; where you write the check yourself, `value != null` does the same.

Reference: [`isNonNullable`](docs/api/is.md#isnonnullable). Examples, from the basic use to the advanced ones: [`examples/is/isNonNullable/`](examples/is/isNonNullable/).

### Arrays and objects

#### `is.isArray`

Returns `true` for an array, as `Array.isArray` does, including an array from another realm, and narrows the type better. `unknown` becomes `unknown[]`, not `any[]`, so TypeScript still checks what you do with the items. A `readonly` array is taken out of a union: `string | readonly string[]` becomes `readonly string[]`, and `string` in the `else` branch, where `Array.isArray` leaves the whole union. A typed array, such as a `Uint8Array`, isn't an array, and `any` stays `any`.

Reference: [`isArray`](docs/api/is.md#isarray). Examples, from the basic use to the advanced ones: [`examples/is/isArray/`](examples/is/isArray/).

#### `is.isPlainObject`

Returns `true` for a plain object: one made by an object literal, `new Object()`, `JSON.parse` or `Object.create(null)`, also in another realm. Precisely, an object whose prototype is `null` or has no prototype itself, and that has no `Symbol.toStringTag` and no `Symbol.iterator`. So it returns `false` for arrays, dates, maps, sets, errors, promises, functions, class instances, objects made by `Object.create` from another object, `Math`, `JSON`, `arguments` and module namespaces. It narrows `unknown` to `Record<PropertyKey, unknown>`, whose properties are `unknown` until you check them; from a union such as `Settings | string`, it keeps `Settings` with its properties. Use it to check that parsed JSON is an object before you read its fields, and to tell data that `JSON.stringify` or a merge can go through from objects that keep their data elsewhere.

Reference: [`isPlainObject`](docs/api/is.md#isplainobject). Examples, from the basic use to the advanced ones: [`examples/is/isPlainObject/`](examples/is/isPlainObject/).

### Assertions

#### `is.assert`

`assert(value, message?)` throws an `Error` named `AssertionError` when `value` is falsy, and returns nothing otherwise. Its return type, `asserts value`, narrows the expression you pass for the rest of the scope: `assert(order !== undefined)` narrows `order`, and `assert(isPlainObject(data))` narrows `data`.

`message` is the message of the error, `Assertion failed` by default. It can also be a function that returns the message, called only when the check fails, so a message that takes work to build costs nothing while the checks pass. If the function returns `undefined` or `null`, the default message is used, any other value is converted to a string, and if the function throws, its error is thrown instead. A `message` that is neither a string nor a function throws a `TypeError` on every call, even when `value` is truthy, so the mistake shows at once and not on the day the check fails.

The error is a plain `Error`, not a class of its own: check it with `error.name === "AssertionError"`, which also matches the error of `assert` from Node.js. If that `assert`, or the one of a test runner, is in the same file, rename one of them: `import { assert as check } from "@thainanluiz/tssuper/is"`.

Reference: [`assert`](docs/api/is.md#assert). Examples, from the basic use to the advanced ones: [`examples/is/assert/`](examples/is/assert/).

<!-- #endregion sections -->
