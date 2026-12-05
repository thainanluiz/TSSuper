# TSSuper

![TSSuper logo](https://raw.githubusercontent.com/thainanluiz/TSSuper/main/assets/logo/tssuper259x259.png "TSSuper logo")

[![npm](https://img.shields.io/npm/v/@thainanluiz/tssuper)](https://www.npmjs.com/package/@thainanluiz/tssuper)
[![CI](https://github.com/thainanluiz/TSSuper/actions/workflows/test.yml/badge.svg)](https://github.com/thainanluiz/TSSuper/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/github/license/thainanluiz/TSSuper)](https://github.com/thainanluiz/TSSuper/blob/main/LICENSE)
[![Types included](https://img.shields.io/npm/types/@thainanluiz/tssuper)](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md)
[![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)](https://github.com/thainanluiz/TSSuper/blob/main/package.json)

<!-- #region intro -->

Small, typed utilities for TypeScript and JavaScript: random numbers, rounding and statistics, delays, retries and timeouts, debounce and throttle, limited concurrency, and type guards.

<!-- #endregion intro -->

The documentation, with search, is at [thainanluiz.github.io/TSSuper](https://thainanluiz.github.io/TSSuper/).

<!-- #region highlights -->

- **Zero runtime dependencies.** Installing TSSuper adds nothing else to your project.
- **Written in TypeScript.** Type declarations are included, for both ES modules and CommonJS.
- **Tree-shakable.** Import a module by its subpath, and your bundle keeps only the functions you use: up to 2.4 KB minified for one function.
- **Strict about input.** Every function validates its input and throws a `TypeError` or `RangeError` with a clear, documented message, instead of returning a wrong result. The type guards of `is` do the opposite job: they accept any value, never throw, and tell you, and TypeScript, what it is.
- **Tested where it runs.** The code uses only the ECMAScript 2020 standard library, timers and `AbortController`, plus `crypto.getRandomValues()` in `math.secureRandomInt`, with no Node.js-only or browser-only APIs. CI checks the packed package on Node.js, Bun, Deno, Chrome, Firefox and WebKit; see [Runtime support](#runtime-support).
- **Cancellable async work.** Every function of `delay` and `async` can be stopped with an `AbortSignal`, and `retry`, `timeout` and `mapLimit` pass a signal of their own to the work they run, so that it stops too. `fixedDelay` and `fixedRepeater` also return a `cancel` function, and the repeater waits for async callbacks.

<!-- #endregion highlights -->

<!-- #region upgrading -->

> Upgrading from 0.2.x? Version 0.3.0 removes `math.sum`, `math.mean` and `math.median`, and the [changelog](https://github.com/thainanluiz/TSSuper/blob/main/CHANGELOG.md) names the replacements of each. Upgrading from 0.1.x? Version 0.2.0 has two breaking changes, described in the [changelog](https://github.com/thainanluiz/TSSuper/blob/main/CHANGELOG.md). Upgrading from 0.0.12? Read the [migration guide to 0.1.0](https://github.com/thainanluiz/TSSuper/blob/main/docs/migration/0.1.0.md) too.

<!-- #endregion upgrading -->

<!-- #region getting-started -->

## Install

```sh
npm install @thainanluiz/tssuper
```

```sh
pnpm add @thainanluiz/tssuper
```

```sh
yarn add @thainanluiz/tssuper
```

```sh
bun add @thainanluiz/tssuper
```

```sh
deno add npm:@thainanluiz/tssuper
```

Deno 2.9 and later don't install an npm package published less than 24 hours ago, by default. To use a new version on the day it comes out, pass `--min-dep-age=0` to `deno add`, `deno install` or `deno run`, or set `minimumDependencyAge` in `deno.json`.

## Quick start

```ts
import { randomInt, round } from "@thainanluiz/tssuper/math";
import { sleep } from "@thainanluiz/tssuper/delay";
import { retry } from "@thainanluiz/tssuper/async";
import { isArray } from "@thainanluiz/tssuper/is";

// A random integer from 1 to 6, both inclusive
console.log(randomInt({ min: 1, max: 6 })); // => 4 (1 to 6)

// Round to 2 decimal places, halves away from zero
console.log(round(1.005, { decimalPlaces: 2 })); // => 1.01

// Check data of unknown type, such as parsed JSON: TypeScript then knows it's an array
const tags: unknown = JSON.parse('["sale", "new"]');
if (isArray(tags)) console.log(tags.length); // => 2

// Wait half a second
await sleep(500);

// Call a task again after a failure: up to 3 calls, half a second apart
const answer = await retry(
  (attempt) => {
    if (attempt === 1) throw new Error("Service busy"); // a stand-in for a failed request
    return "ok";
  },
  { attempts: 3, delay: 500 },
);
console.log(answer); // => ok

// Invalid input throws right away, with the cause in the class and the message
try {
  sleep(-1);
} catch (error) {
  console.log(error instanceof RangeError); // => true
  console.log((error as Error).message); // => ms must be a positive number (at most 2147483647)
}
```

With CommonJS:

```js
const { randomInt, round } = require("@thainanluiz/tssuper/math");
```

More examples, one real task per file, are in the [`examples`](https://github.com/thainanluiz/TSSuper/tree/main/examples) folder. Each function has a folder of them, from the basic use to the advanced ones, such as [`examples/math/round/`](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/round) or [`examples/async/retry/`](https://github.com/thainanluiz/TSSuper/tree/main/examples/async/retry).

## Importing

Each module has its own subpath, which exports its functions and types by name. The package root exports every module as a namespace:

```ts
// From a subpath
import { randomInt, round } from "@thainanluiz/tssuper/math";
import { fixedDelay, fixedRepeater, sleep } from "@thainanluiz/tssuper/delay";
import { retry } from "@thainanluiz/tssuper/async";
import { isPlainObject, assert } from "@thainanluiz/tssuper/is";

// From the root
import { math, delay, async, is } from "@thainanluiz/tssuper";
```

`async` is a valid name for an import or a variable, but `async.retry(...)` next to the `async` keyword is easy to misread, so these docs import the functions of `async` by name from its subpath.

Both ways work with ES modules, CommonJS and TypeScript, and give the same functions. In code that a bundler packs for the browser, prefer the subpaths: with any bundler, the bundle then keeps only the functions you import. Elsewhere, such as in Node.js, choose the style you prefer. The subpaths were added in 0.2.0; the [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#importing) has the measured sizes and the details.

<!-- #endregion getting-started -->

## API

Functions take their input as named properties of an object, such as `randomInt({ min: 1, max: 6 })`. From 0.2.0 on, a new function whose only required input is a single value takes that value directly, followed by an optional object of options, as in `sleep(500, { signal })`. The [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md) explains the conventions and links to the reference of each module, generated from the source code, which documents every parameter, limit, error message and edge case. Editors show the same documentation on hover.

### `math`

From `@thainanluiz/tssuper/math`, or as `math` from the root.

| Function | What it does |
| --- | --- |
| [`randomInt({ min?, max? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#mathrandomint) | Returns a random integer from `min` to `max`, both inclusive (0 to 10 by default). It uses `Math.random()`, so it is not for security: for integers that must be hard to predict, use `secureRandomInt`. |
| [`randomFloat({ min?, max? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#mathrandomfloat) | Returns a random number from `min` up to, but not including, `max` (0 to 1 by default, like `Math.random()`). It uses `Math.random()` too, so it is not for passwords, tokens or keys. |
| [`secureRandomInt({ min?, max? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#mathsecurerandomint) | Like `randomInt`, but drawn from `crypto.getRandomValues()`, for integers that must be hard to predict, such as a raffle winner or a verification code. For tokens and keys, use `crypto.randomUUID()`: one integer has too few random bits. |
| [`round(value, { decimalPlaces? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#mathround) | Rounds `value` to `decimalPlaces` decimal places (0 by default), halves away from zero: `1.005` becomes `1.01` with 2 places, and `-2.5` becomes `-3`, where `Math.round` gives `-2`. |
| [`clamp(value, { min?, max? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#mathclamp) | Limits `value` to the range from `min` to `max`, both inclusive. Omit a bound to limit one side only. |
| [`sumDecimal(values)`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#mathsumdecimal) | Returns the sum of an array of numbers, each read by its decimal value, as JavaScript prints it, rounded once. For values typed by people, such as prices: `[10.2, 5.6, 3.3]` sums to `19.1`, where adding with `+` gives `19.099999999999998`. A value already off from a calculation stays off. |
| [`meanDecimal(values)`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#mathmeandecimal) | Returns the mean of an array of numbers, each read by its decimal value, rounded once: `[7.1, 8.2]` gives `7.65`. An empty array throws. |
| [`medianDecimal(values)`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#mathmediandecimal) | Returns the middle value of an array of numbers, in numeric order, or the midpoint of the decimal values of the two in the middle: `[0.1, 0.2]` gives `0.15`. The array passed in is not changed. An empty array throws. |
| [`sumBinary(values)`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#mathsumbinary) | Returns the exact sum of the stored binary values of an array of numbers, rounded once, as `Math.sumPrecise` does. For computed values, such as scientific data: `[1e16, 1, -1e16]` sums to `1`, where adding one by one gives `0`. |
| [`meanBinary(values)`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#mathmeanbinary) | Returns the exact mean of the stored binary values of an array of numbers, rounded once, and always finite for finite numbers. An empty array throws. |
| [`medianBinary(values)`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#mathmedianbinary) | Returns the middle value of an array of numbers, in numeric order, or the exact midpoint of the two stored values in the middle. The array passed in is not changed. An empty array throws. |
| [`formatNumber({ number, decimalPlaces })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#mathformatnumber) | **Deprecated.** Use `round`, which rounds the same way and takes the number directly. |

### `delay`

From `@thainanluiz/tssuper/delay`, or as `delay` from the root.

| Function | What it does |
| --- | --- |
| [`sleep(ms, { signal? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#delaysleep) | Waits `ms` milliseconds. Returns a promise that resolves with nothing, or rejects with the abort reason if `signal` aborts first. |
| [`fixedDelay({ ms, breakAt?, returnElapsed?, signal? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#delayfixeddelay) | Waits `ms` milliseconds, or `breakAt` milliseconds if that is shorter, or until `cancel()` is called or `signal` aborts. Returns `{ promise, cancel }`; the promise can resolve with the elapsed time. |
| [`fixedRepeater({ callback, ms, times, signal? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#delayfixedrepeater) | Calls `callback` `times` times, one call every `ms` milliseconds, waiting for async callbacks so calls never overlap. Returns `{ promise, cancel }`; the promise resolves with the number of calls made. |

`cancel()` resolves the promise, while aborting `signal` rejects it with the signal's reason, as `fetch` does. See [Stopping early](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/delay.md#stopping-early-cancel-and-signal).

### `async`

From `@thainanluiz/tssuper/async`, or as `async` from the root.

| Function | What it does |
| --- | --- |
| [`retry(fn, { attempts?, delay?, shouldRetry?, signal? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#asyncretry) | Calls `fn` until it succeeds, up to `attempts` calls in total (3 by default), waiting `delay` milliseconds after each failure. Returns a promise of the result, which rejects with the error of the last call if every call fails. |
| [`timeout({ task, ms, signal? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#asynctimeout) | Runs `task` with a time limit of `ms` milliseconds. Returns a promise of its result, which rejects with an `Error` named `TimeoutError` if the time runs out first. `task` receives a signal that aborts at that moment, to pass on, as in `fetch(url, { signal })`. |
| [`debounce({ callback, ms, leading?, trailing?, maxWait?, signal? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#asyncdebounce) | Returns a function that runs `callback` once the calls stop for `ms` milliseconds, with the arguments of the last call, as for a search box that searches when the user stops typing. It has `cancel()`, `flush()` and `pending()`, and returns `undefined`. An error in a delayed call is uncaught: handle errors inside `callback`. |
| [`throttle({ callback, ms, leading?, trailing?, signal? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#asyncthrottle) | Returns a function that runs `callback` at most once every `ms` milliseconds while the calls go on, and never twice less than `ms` apart, as for an update while the user scrolls. Same methods and errors as `debounce`. |
| [`mapLimit({ items, callback, concurrency, signal? })`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#asyncmaplimit) | Calls `callback` for each item, with at most `concurrency` calls at a time. Returns a promise of the results, in the order of `items`; the first failure rejects it, and no other item starts. |

### `is`

From `@thainanluiz/tssuper/is`, or as `is` from the root. The guards take any value, return `true` or `false` and never throw; when they return `true`, TypeScript narrows the type of the value. The [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#type-guards-and-assert) explains narrowing, and why there is no guard where `typeof` already does the job.

| Function | What it does |
| --- | --- |
| [`isDefined(value)`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#isisdefined) | Returns `true` when `value` isn't `undefined`; `null` counts as defined. As a callback, `items.filter(isDefined)` drops the `undefined` items, also for TypeScript. |
| [`isNonNullable(value)`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#isisnonnullable) | Returns `true` when `value` is neither `null` nor `undefined`, as in `items.filter(isNonNullable)`. |
| [`isArray(value)`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#isisarray) | Returns `true` for an array, as `Array.isArray` does, but narrows `unknown` to `unknown[]` instead of `any[]`, and takes a `readonly` array out of a union. |
| [`isPlainObject(value)`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#isisplainobject) | Returns `true` for an object made by `{}`, `JSON.parse` or `Object.create(null)`, and `false` for arrays, dates, maps, class instances and other objects. |
| [`assert(value, message?)`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#isassert) | Throws an `Error` named `AssertionError` when `value` is falsy, with `message` or `Assertion failed`, and otherwise narrows like an `if`, for the rest of the scope. `message` can be a function, called only when the check fails. |

The types are exported too: `RandomIntProps`, `RandomFloatProps`, `SecureRandomIntProps`, `RoundOptions`, `ClampOptions` and the deprecated `FormatNumberProps` from `math`; `SleepOptions`, `FixedDelayProps`, `FixedRepeaterProps` and `AbortSignalLike` from `delay`; `RetryOptions`, `RetryContext`, `TimeoutProps`, `DebounceProps`, `ThrottleProps`, `DebouncedFunction`, `ThrottledFunction`, `MapLimitProps`, `TaskSignal` and `AbortSignalLike` from `async`. From the root, they are `math.RandomIntProps`, `delay.AbortSignalLike` and so on. The `AbortSignalLike` of `delay` and the one of `async` have the same shape, so the same signal fits both.

## Runtime support

<!-- #region runtime-support -->

| Runtime | Status |
| --- | --- |
| Node.js 22, 24 and 26 | **Tested.** CI runs the type check, the whole test suite, the package checks, the examples and the conformance checks on each version. The package declares Node.js 22 as its minimum in `engines` (`"node": ">=22"`). |
| Bun 1.4.4 and Deno 2.9.8 | **Tested.** CI runs the conformance checks on the packed package, with `import` and with `require`. Newer versions are expected to work. |
| Chrome, Firefox and WebKit | **Tested.** CI runs the same conformance checks in a page, from a bundle built with esbuild and from an import map: in the stable Chrome of the CI runner, on Linux, and in the Firefox and WebKit builds of Playwright 1.65.1 (Firefox 159 and WebKit 27.2), on macOS. WebKit is the engine of Safari; Safari itself isn't tested. |
| Chrome and Edge 98, Firefox 97 and Safari 15.4, or later | **Expected to work.** The code uses no API newer than these versions (see [What the code needs](#what-the-code-needs)), but CI doesn't run on them. |
| Node.js before 22, and runtimes below the versions above | **Not supported.** The code may still run there, as described below, but nothing checks it. |

The conformance checks cover the 25 exported functions, from the package root and from the subpaths, each with a valid call and, for the 21 that throw on invalid input, an exact error message. They also check what can differ between runtimes: real timers, aborting with `AbortController` and `AbortSignal.timeout`, the runtime's `crypto`, the signal that the functions of `async` give to the work they run, taken by the runtime's own `fetch`, and the exact results of the sums, means and medians of `math`.

### What the code needs

- The source uses only the ECMAScript 2020 standard library, the `setTimeout`, `clearTimeout`, `setInterval` and `clearInterval` timers, `AbortController` and, in `math.secureRandomInt`, `crypto.getRandomValues()`, which it reads from `globalThis` when it is called. The type check fails if the source uses any other API, such as `process`, `Buffer` or `window`.
- The newest of these is `abort(reason)` of `AbortController`, which the functions of `async` use. It sets the minimum versions: Chrome and Edge 98, Firefox 97, Safari 15.4 and Node.js 17.2.
- A runtime without `crypto.getRandomValues()`, such as React Native without a polyfill, can use every function except `math.secureRandomInt`, which throws an `Error` there.
- The package ships an ES module build and a CommonJS build, both compiled for ES2020, with type declarations for each, and is marked as free of side effects for tree shaking. Browsers load it through a bundler or an import map: it needs no build of its own.

On an older Node.js, npm and pnpm still install the package, with at most a warning, unless `engine-strict` is set, and Yarn 1 refuses to install it unless run with `--ignore-engines`. Most of the code may still run there, except the functions of `async`, which need Node.js 17.2 or later for `abort(reason)`, and `math.secureRandomInt`, which needs the global `crypto` of Node.js 19 or later. Such versions are not tested or supported.

Dropping a tested runtime, or raising one of the minimum versions above, is a breaking change; testing a new runtime is not (see the [versioning policy](https://github.com/thainanluiz/TSSuper/blob/main/docs/versioning.md#supported-runtimes)).

<!-- #endregion runtime-support -->

## Documentation

- [Documentation site](https://thainanluiz.github.io/TSSuper/): the guide, the API reference, the reference of each module, the examples, the changelog, the migration guide and the versioning policy, in one place and with search. It documents the latest release, while the links below lead to the files on the `main` branch, which can be ahead of it.
- [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md): importing, conventions and the list of functions, with links to the reference of [`math`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/math.md), [`delay`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/delay.md), [`async`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/async.md) and [`is`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/is.md), generated from the source code.
- [Examples](https://github.com/thainanluiz/TSSuper/tree/main/examples)
- [Changelog](https://github.com/thainanluiz/TSSuper/blob/main/CHANGELOG.md)
- [Migration guide from 0.0.12 to 0.1.0](https://github.com/thainanluiz/TSSuper/blob/main/docs/migration/0.1.0.md)
- [Versioning policy](https://github.com/thainanluiz/TSSuper/blob/main/docs/versioning.md): while the version is below 1.0.0, a breaking change bumps the minor version.
- [Contributing](https://github.com/thainanluiz/TSSuper/blob/main/CONTRIBUTING.md) and the [Code of Conduct](https://github.com/thainanluiz/TSSuper/blob/main/CODE_OF_CONDUCT.md)
- [Security policy](https://github.com/thainanluiz/TSSuper/blob/main/SECURITY.md): supported versions and how to report a vulnerability privately.

## License

Released under the [MIT License](https://github.com/thainanluiz/TSSuper/blob/main/LICENSE). Copyright (c) 2024 Thainan Luiz.

Versions 0.0.12 and earlier were published under GPL-3.0-only.
