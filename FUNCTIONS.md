# API reference

TSSuper has three modules, `math`, `delay` and `async`. This page explains how to import them and the conventions every function follows, and lists the functions and types of each module. The reference of each module, with every parameter, limit, default, error message and edge case, is generated from the documentation comments in the source code: [`math`](docs/api/math.md), [`delay`](docs/api/delay.md) and [`async`](docs/api/async.md). Editors show the same documentation when you hover over a function or a type. For the changes from 0.0.12, see the [migration guide](docs/migration/0.1.0.md).

## Contents

- [Importing](#importing)
- [Conventions](#conventions)
  - [Stopping early with a signal](#stopping-early-with-a-signal)
- [`math`](#math)
  - [Random numbers](#random-numbers): [Choosing a random function](#choosing-a-random-function), [`math.randomInt`](#mathrandomint), [`math.randomFloat`](#mathrandomfloat), [`math.secureRandomInt`](#mathsecurerandomint)
  - [Rounding and limits](#rounding-and-limits): [`math.round`](#mathround), [`math.clamp`](#mathclamp)
  - [Statistics](#statistics): [Choosing between decimal and binary](#choosing-between-decimal-and-binary), [`math.sumDecimal`](#mathsumdecimal), [`math.meanDecimal`](#mathmeandecimal), [`math.medianDecimal`](#mathmediandecimal), [`math.sumBinary`](#mathsumbinary), [`math.meanBinary`](#mathmeanbinary), [`math.medianBinary`](#mathmedianbinary), and the deprecated [`math.sum`](#mathsum), [`math.mean`](#mathmean) and [`math.median`](#mathmedian)
  - [Types: `math.RandomIntProps`, `math.RandomFloatProps`, `math.SecureRandomIntProps`, `math.RoundOptions`, `math.ClampOptions`](#math-types)
  - [Deprecated](#deprecated): [`math.formatNumber`](#mathformatnumber)
- [`delay`](#delay)
  - [Stopping early: `cancel()` and `signal`](#stopping-early-cancel-and-signal)
  - [`delay.fixedDelay`](#delayfixeddelay)
  - [`delay.fixedRepeater`](#delayfixedrepeater)
  - [`delay.sleep`](#delaysleep)
  - [Types: `delay.FixedDelayProps`, `delay.FixedRepeaterProps`, `delay.SleepOptions`, `delay.AbortSignalLike`](#delay-types)
- [`async`](#async)
  - [Choosing between `delay` and `async`](#choosing-between-delay-and-async)
  - [Retrying and timing out](#retrying-and-timing-out): [`async.retry`](#asyncretry), [`async.timeout`](#asynctimeout)
  - [Concurrency](#concurrency): [`async.mapLimit`](#asyncmaplimit)
  - [Types: `async.RetryOptions`, `async.RetryContext`, `async.TimeoutProps`, `async.MapLimitProps`, `async.TaskSignal`, `async.AbortSignalLike`](#async-types)

## Importing

Each module can be imported in two ways, with ES modules, CommonJS and TypeScript.

From its subpath, which exports the module's functions and types by name (added in 0.2.0):

```ts
// ES modules and TypeScript
import { randomInt, round, type RandomIntProps } from "@thainanluiz/tssuper/math";
import { fixedDelay, fixedRepeater, sleep, type FixedDelayProps } from "@thainanluiz/tssuper/delay";
import { retry, type RetryOptions } from "@thainanluiz/tssuper/async";

// CommonJS
const { randomInt, round } = require("@thainanluiz/tssuper/math");
const { fixedDelay, fixedRepeater, sleep } = require("@thainanluiz/tssuper/delay");
const { retry } = require("@thainanluiz/tssuper/async");
```

From the package root, which exports each module as a namespace:

```ts
// ES modules and TypeScript
import { math, delay, async } from "@thainanluiz/tssuper";

// CommonJS
const { math, delay, async } = require("@thainanluiz/tssuper");
```

`async` is a valid name for an import or a variable, but `async.retry(...)` next to the `async` keyword is easy to misread. Code examples in these docs import the functions of `async` by name from its subpath.

Both ways give the same functions and types: `math.randomInt` from the root is the same function as `randomInt` from `@thainanluiz/tssuper/math`, and `math.RandomIntProps` is the same type as `RandomIntProps`. Importing from both in one project doesn't duplicate any code. This page names each function by its namespace, as in `math.randomInt`.

**Which one to use.** In code that a bundler packs for the browser, prefer the subpaths: with any bundler, the bundle keeps only the functions you import. Measured with esbuild, one function takes 0.5 to 2.4 KB minified (0.3 to 1.2 KB gzipped), and Rollup reduces a `sleep` call without options to 0.25 KB. From the root, Rollup also keeps only the functions you use, but esbuild keeps every function of each module you use: 7.2 KB minified for `math`, 3.0 KB for `delay` and 3.9 KB for `async` (2.6, 1.2 and 1.4 KB gzipped). Where bundle size doesn't matter, such as in Node.js, the two are equivalent: choose the style you prefer.

Notes:

- TypeScript finds the types of the subpaths with every `moduleResolution` setting, including the legacy `node` (`node10`).
- The subpaths need a tool that reads the `exports` field of `package.json`, as Node.js, Deno, Bun and current bundlers do. With a tool that ignores it, such as webpack 4, import from the root.
- With ES modules, `math`, `delay` and `async` are module namespace objects, like the result of `import * as math from "..."`: they have no prototype and can't be extended. Use `Object.hasOwn(math, "randomInt")` or `"randomInt" in math` instead of `math.hasOwnProperty("randomInt")`. With CommonJS, they are plain objects.

## Conventions

These rules apply to every function:

- **Arguments.** A function takes a single object argument, its props. The exception, from 0.2.0 on, is a new function whose only required input is a single value, such as `delay.sleep(ms, options?)` or `math.clamp(value, options?)`: it takes that value as its first argument, followed by an optional options object. Functions added earlier, such as `delay.fixedDelay`, keep their props object. Any object is accepted as props or options, including class instances (properties can be getters) and objects without a prototype; `null`, primitives, arrays and functions are not. Unknown properties are ignored.
- **Validation on the call.** The input is checked when the function is called, before any timer starts, in this order: the argument first (for a function that takes a value and options, such as `delay.sleep`, the value, then the options object), then each property in the order its type declares it, which is the order of the property tables in the reference, with its type checked before its value, and relations between properties, such as `min` greater than `max`, last. The first failure is thrown. The functions of `delay` and `async` throw on the call; their promise never rejects because of invalid input. The one exception is a value returned by a function you pass, which can only be checked once it is returned, such as the wait returned by the `delay` function of `async.retry`: an invalid one rejects the promise with a `TypeError` or a `RangeError`.
- **Two error classes.** A `TypeError` means a value has the wrong type, such as a string instead of a number, `null`, or a missing required property. A `RangeError` means the type is right but the value is not allowed, such as a number out of range, `NaN`, or a fraction where an integer is required. A message that describes both requirements is used with both classes: `delay.fixedDelay({ ms: "1000" })` throws a `TypeError` and `delay.fixedDelay({ ms: -1 })` throws a `RangeError`, with the same message. Both classes extend `Error`.
- **Errors that aren't about the input.** They come only after the input is validated, so invalid input always gives a `TypeError` or a `RangeError`. A function that returns a promise rejects it with them; the others throw them. They come from four places:
  - **The runtime.** A runtime without an API the function needs, such as `crypto.getRandomValues()` for `math.secureRandomInt`, gives a plain `Error`.
  - **A time limit.** When `async.timeout` runs out of time, it rejects with an `Error` named `TimeoutError`. Check it by its `name`: `error.name === "TimeoutError"` also matches the `DOMException` of `AbortSignal.timeout()`.
  - **The signal.** Aborting it rejects the promise with its reason (see [Stopping early with a signal](#stopping-early-with-a-signal)).
  - **Your own code.** An error thrown by a function you pass, or a rejection of the promise it returns, is passed on as it came, never wrapped. `async.retry` passes on the error of the last call, and `async.mapLimit` the first error.
- **Exact messages.** The class and the text of every error message are part of the public API (see the [versioning policy](docs/versioning.md)), and so are the `name` and the message of an error that isn't about the input, and which error is passed on. The reference lists them for each function, grouped by class, with the condition that throws each one.
- **Optional means omitted or `undefined`.** An optional property that is absent or set to `undefined` takes its default. `null` is a value of the wrong type.

### Stopping early with a signal

Every function of `delay` and `async` accepts an optional `signal`, such as the `signal` of an `AbortController`, to stop it early. The rules are the same in both modules:

- **The promise rejects with the reason.** When the signal aborts, the pending timers are cleared and the promise rejects with `signal.reason`, whatever it is: the value passed to `controller.abort(reason)`, a `DOMException` named `AbortError` after `controller.abort()` without an argument, or a `DOMException` named `TimeoutError` for `AbortSignal.timeout(ms)`. If `signal.reason` is `undefined`, as in some old runtimes and polyfills, the promise rejects with an `Error` named `AbortError` and the message `This operation was aborted`.
- **An already aborted signal.** The function doesn't throw: it returns a promise that is already rejected with the reason, without starting any timer or calling any function you passed.
- **The work gets its own signal.** The functions of `async` pass a signal to the function you give them, as in `retry((attempt, signal) => fetch(url, { signal }))`. It aborts with the same reason when your signal aborts, in `async.timeout` also when the time runs out, with the `TimeoutError` as its reason, and in `async.mapLimit` also when a call fails, with its error. Passing it on stops the work in progress, not only the wait for it.
- **Once settled, nothing changes.** Aborting after the promise has settled does nothing.
- **No leftover listener.** The function adds one `abort` listener to the signal and removes it when the work ends, however it ends, so one long-lived signal can be passed to any number of calls.
- **Any abort signal.** The signal is checked by its shape, not its class: any object with a boolean `aborted` and `addEventListener` and `removeEventListener` methods is accepted, such as the `AbortSignal` of browsers, Node.js, Deno and Bun or a polyfill. Its type is `AbortSignalLike`, which `delay` and `async` both export, with the same shape.
- **Handle the rejection.** In Node.js, a rejected promise that nothing handles crashes the process by default. If you start work without awaiting it and its signal may abort, add a `.catch`.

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

- **`math.sumDecimal`, `math.meanDecimal` and `math.medianDecimal`** compute with the decimal value of each number, as JavaScript prints it, the way `math.round` reads it, and round the exact result once: `math.sumDecimal([0.1, 0.2])` is `0.3`, `math.sumDecimal([19.99, 5.01, 0.1])` is `25.1`, and `math.medianDecimal([0.1, 0.2])` is `0.15`. Use them for values that people type, read or copy in decimal: prices, grades, measurements, amounts from a form or a CSV file.
- **`math.sumBinary`, `math.meanBinary` and `math.medianBinary`** compute with the stored binary values, exactly, and round the result once, as the standard `Math.sumPrecise` does for a sum. Use them for values that come from calculations, such as scientific or statistical data, where the stored value is the value. They lose nothing, even with numbers of very different sizes: `math.sumBinary([1e16, 1, -1e16])` is `1`, where adding the numbers one by one gives `0`. With values typed in decimal, they keep the tiny errors of binary: `math.sumBinary([0.1, 0.2])` is `0.30000000000000004`.
- **What decimal can't fix.** `math.sumDecimal`, `math.meanDecimal` and `math.medianDecimal` read each number as JavaScript prints it. A number that is already off when it arrives, because it came from a calculation, stays off: `1.1 * 3` is `3.3000000000000003`, so `math.sumDecimal([1.1 * 3, 0.1])` is `3.4000000000000004`. Round such values with `math.round` first, or keep the values as they were typed.
- **Money.** Keep amounts in integer cents (`1999` for 19.99) and add integers, which every sum adds exactly, or round the result to cents with [`math.round`](#mathround). `math.sumDecimal` gives the expected total of amounts typed in decimal, but integer cents also hold after multiplications, discounts and taxes.

#### `math.sumDecimal`

Returns the sum of an array of numbers, each read by its decimal value, as JavaScript prints it, added exactly and rounded once: `math.sumDecimal([19.99, 5.01, 0.1])` is `25.1`, where `math.sumBinary` gives `25.099999999999998`. A value that arrives already off from a calculation stays off (see above). An empty array sums to `0`. It replaces `math.sum` for values typed in decimal.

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

**`math.sum`, `math.mean` and `math.median` are deprecated since 0.2.3.** They keep working, but they compute with the binary values of the numbers, and that surprises with values typed by people. JavaScript stores most decimal fractions with a tiny error, `0.1` as `0.1000000000000000055…`, so `math.sum([0.1, 0.2])` is `0.30000000000000004`, `math.sum([19.99, 5.01, 0.1])` is `25.099999999999998` where adding the numbers one by one gives `25.1`, and `math.mean([0.1, 0.2])` and `math.median([0.1, 0.2])` are `0.15000000000000002`. Version 0.3.0 replaces them with functions that say which values they add: [`math.sumDecimal`](#mathsumdecimal), [`math.meanDecimal`](#mathmeandecimal) and [`math.medianDecimal`](#mathmediandecimal) for the decimal values, as JavaScript prints them, and `math.sumBinary`, `math.meanBinary` and `math.medianBinary` (above) for the binary values, with the same results as these three, and removes these three (see the [deprecation policy](docs/versioning.md#deprecation)). Until then, keep amounts of money in integer cents, or round the result with [`math.round`](#mathround).

#### `math.sum`

**Deprecated** since 0.2.3 (see above). Returns the sum of an array of numbers: the exact sum of their binary values, rounded once, as the standard `Math.sumPrecise` does. It loses nothing, even with numbers of very different sizes: `math.sum([1e16, 1, -1e16])` is `1`, where adding the numbers one by one gives `0`. An empty array sums to `0`. It takes only arrays, so spread a `Set` or a typed array into one first, as in `math.sum([...set])`.

Reference: [`sum`](docs/api/math.md#sum). Examples, from the basic use to the advanced ones: [`examples/math/sum/`](examples/math/sum/).

#### `math.mean`

**Deprecated** since 0.2.3 (see above). Returns the arithmetic mean of an array of numbers: the exact mean of their binary values, rounded once, so `math.mean([0.1, 0.2])` is `0.15000000000000002`. The mean of finite numbers is always finite, even when their sum is too large for a number. An empty array has no mean and throws a `RangeError`.

Reference: [`mean`](docs/api/math.md#mean). Examples, from the basic use to the advanced ones: [`examples/math/mean/`](examples/math/mean/).

#### `math.median`

**Deprecated** since 0.2.3 (see above). Returns the middle value of an array of numbers, in numeric order, unchanged, or, when the array has an even length, the exact midpoint of the binary values of the two in the middle, rounded once, so `math.median([0.1, 0.2])` is `0.15000000000000002`. It sorts a copy, so the array passed in doesn't change. An empty array has no median and throws a `RangeError`.

Reference: [`median`](docs/api/math.md#median). Examples, from the basic use to the advanced ones: [`examples/math/median/`](examples/math/median/).

`math.sumDecimal`, `math.meanDecimal`, `math.medianDecimal`, `math.sumBinary`, `math.meanBinary` and `math.medianBinary`, and the deprecated `math.sum`, `math.mean` and `math.median`, take the same input: an array whose elements are all finite numbers. The error for an invalid element gives its index.

<a id="math-types"></a>

### Types: `math.RandomIntProps`, `math.RandomFloatProps`, `math.SecureRandomIntProps`, `math.RoundOptions`, `math.ClampOptions`

[`RandomIntProps`](docs/api/math.md#randomintprops), [`RandomFloatProps`](docs/api/math.md#randomfloatprops) and [`SecureRandomIntProps`](docs/api/math.md#securerandomintprops) are the types of the props of `randomInt`, `randomFloat` and `secureRandomInt`, and [`RoundOptions`](docs/api/math.md#roundoptions) and [`ClampOptions`](docs/api/math.md#clampoptions) are the types of the options of `round` and `clamp`. All five are exported as types of the `math` namespace, and by name from `@thainanluiz/tssuper/math`.

### Deprecated

A deprecated function still works as documented, with the same results and error messages, until a breaking release removes it. The [deprecation policy](docs/versioning.md#deprecation) explains the rules.

#### `math.formatNumber`

**Deprecated** since 0.2.1. Use [`math.round`](#mathround), which rounds the same way and takes the number directly: `math.formatNumber({ number, decimalPlaces })` returns the same result as `math.round(number, { decimalPlaces })` for every input `formatNumber` accepts. The error messages of the two functions differ. The type of its props, [`math.FormatNumberProps`](docs/api/math.md#formatnumberprops), is deprecated with it. Neither will be removed before 1.0.0.

Reference: [`formatNumber`](docs/api/math.md#formatnumber). Example of moving to `math.round`: [`examples/math/round/06-replace-format-number.ts`](examples/math/round/06-replace-format-number.ts).

## `delay`

Import it from the root as `delay`, or import its functions and types by name from `@thainanluiz/tssuper/delay` (see [Importing](#importing)). Reference: [`docs/api/delay.md`](docs/api/delay.md).

### Stopping early: `cancel()` and `signal`

Every function in `delay` accepts an optional `signal`, such as the `signal` of an `AbortController`, and `fixedDelay` and `fixedRepeater` also return a `cancel` function. `cancel()` resolves the promise, as if the work had ended, while aborting the signal rejects it with the signal's reason, as `fetch` does. The [reference](docs/api/delay.md#stopping-early-cancel-and-signal) compares the two, and [Stopping early with a signal](#stopping-early-with-a-signal) has the rules for the signal.

### `delay.fixedDelay`

Waits a number of milliseconds, or less with `breakAt`, `cancel()` or `signal`, and returns `{ promise, cancel }`. The promise can resolve with the elapsed time.

Reference: [`fixedDelay`](docs/api/delay.md#fixeddelay). Examples, from the basic use to the advanced ones: [`examples/delay/fixedDelay/`](examples/delay/fixedDelay/).

### `delay.fixedRepeater`

Calls a function a fixed number of times at a fixed interval, waiting for async callbacks so calls never overlap, and returns `{ promise, cancel }`. The promise resolves with the number of calls made.

Reference: [`fixedRepeater`](docs/api/delay.md#fixedrepeater). Examples, from the basic use to the advanced ones: [`examples/delay/fixedRepeater/`](examples/delay/fixedRepeater/), with an async callback in [`03-check-until-done.ts`](examples/delay/fixedRepeater/03-check-until-done.ts).

### `delay.sleep`

Waits a number of milliseconds and returns a promise, which rejects with the signal's reason if `signal` aborts first.

Reference: [`sleep`](docs/api/delay.md#sleep). Examples, from the basic use to the advanced ones: [`examples/delay/sleep/`](examples/delay/sleep/).

<a id="delay-types"></a>

### Types: `delay.FixedDelayProps`, `delay.FixedRepeaterProps`, `delay.SleepOptions`, `delay.AbortSignalLike`

[`FixedDelayProps`](docs/api/delay.md#fixeddelayprops), [`FixedRepeaterProps`](docs/api/delay.md#fixedrepeaterprops) and [`SleepOptions`](docs/api/delay.md#sleepoptions) are the props and options of the three functions. [`AbortSignalLike`](docs/api/delay.md#abortsignallike) is the type of `signal`: the part of the standard `AbortSignal` that TSSuper uses, so code that uses it needs neither the DOM nor the Node.js typings. All four are exported as types of the `delay` namespace, and by name from `@thainanluiz/tssuper/delay`.

## `async`

Import its functions and types by name from `@thainanluiz/tssuper/async`, or use it from the root as `async` (see [Importing](#importing)). Reference: [`docs/api/async.md`](docs/api/async.md).

### Choosing between `delay` and `async`

- **Repeating versus retrying.** `delay.fixedRepeater` calls a function a fixed number of times at a fixed rhythm, whatever each call returns, as in polling or a countdown, and a call that fails stops it. `async.retry` calls a function again only after it fails, until a call succeeds or the attempts run out, as with a request that fails now and then.
- **A loop with `delay.sleep`.** Trying something, waiting with `delay.sleep` and trying again is what `async.retry` does, with the limit on calls, the error of the last call and the signal handled for you.
- **Waiting versus limiting.** `delay.sleep(ms)` waits for a time. `async.timeout({ task, ms })` gives other work a time limit: it rejects with a `TimeoutError` if the work takes longer, and aborts the signal it gave the work, so that the work stops too.
- **Many tasks at once.** `async.mapLimit` runs a function over a list with at most `concurrency` calls at a time. It has no counterpart in `delay`. Unlike `Promise.all(items.map(callback))`, which starts every call at once and keeps running them after one fails, it never runs more than `concurrency` calls and starts no new one after the first failure.

### Retrying and timing out

`async.retry` and `async.timeout` combine: each attempt of `retry` can have its own time limit, as in `retry(() => timeout({ task: (signal) => fetch(url, { signal }), ms: 5000 }), { attempts: 3 })`. To stop the whole thing with a signal of your own, pass it to `retry`, and pass the signal that `retry` gives each attempt on to `timeout`. The example [`retry/06-with-timeout-and-abort.ts`](examples/async/retry/06-with-timeout-and-abort.ts) shows both, and [`retry/05-backoff-with-jitter.ts`](examples/async/retry/05-backoff-with-jitter.ts) shows exponential backoff with the `delay` function of `retry`.

#### `async.retry`

Calls a function until it succeeds, up to `attempts` calls in total, 3 by default, waiting `delay` milliseconds after each failure, and returns a promise of its result. The function receives the number of the call, starting at 1, and a signal to pass on to the work it starts. If every call fails, or `shouldRetry` says another call won't help, the promise rejects with the error of the last call, as it came. For exponential backoff, `delay` can be a function: the reference shows how.

Reference: [`retry`](docs/api/async.md#retry). Examples, from the basic use to the advanced ones: [`examples/async/retry/`](examples/async/retry/).

#### `async.timeout`

Runs a task with a time limit and returns a promise of its result, which rejects with an `Error` named `TimeoutError` if the task takes longer than `ms` milliseconds. The task is a function that receives a signal, which aborts when the time runs out: pass it on, as in `fetch(url, { signal })`, so that the work stops too. For a promise you already have, pass `task: () => promise`: `timeout` then stops waiting for it when the time runs out, but the work goes on.

Reference: [`timeout`](docs/api/async.md#timeout). Examples, from the basic use to the advanced ones: [`examples/async/timeout/`](examples/async/timeout/).

### Concurrency

#### `async.mapLimit`

Calls a function for each item of an array, with at most `concurrency` calls running at a time, and returns a promise of the results, in the order of the items. The function receives the item, its index and a signal to pass on to the work it starts. The first call that fails makes the promise reject with its error, no other item starts, and the signal of the calls still running aborts, so their work can stop too.

Reference: [`mapLimit`](docs/api/async.md#maplimit). Examples, from the basic use to the advanced ones: [`examples/async/mapLimit/`](examples/async/mapLimit/).

<a id="async-types"></a>

### Types: `async.RetryOptions`, `async.RetryContext`, `async.TimeoutProps`, `async.MapLimitProps`, `async.TaskSignal`, `async.AbortSignalLike`

[`RetryOptions`](docs/api/async.md#retryoptions) is the type of the options of `retry`, and [`RetryContext`](docs/api/async.md#retrycontext) the type of the argument of its `delay` function: the number of the call that failed and its error. [`TimeoutProps`](docs/api/async.md#timeoutprops) and [`MapLimitProps`](docs/api/async.md#maplimitprops) are the types of the props of `timeout` and `mapLimit`. [`TaskSignal`](docs/api/async.md#tasksignal) is the type of the signal that the functions of `async` pass to your function: the `AbortSignal` of the DOM or Node.js typings when your project has them, so you can pass it to `fetch` without a cast, and `AbortSignalLike` otherwise. [`AbortSignalLike`](docs/api/async.md#abortsignallike) is the type of the `signal` option, with the same shape as `delay.AbortSignalLike`. All six are exported as types of the `async` namespace, and by name from `@thainanluiz/tssuper/async`.
