# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
While the version is below 1.0.0, a breaking change bumps the minor version (see the [versioning policy](https://github.com/thainanluiz/TSSuper/blob/main/docs/versioning.md)).

## [Unreleased]

### Fixed

- The reference of `async.retry` showed exponential backoff with `100 * 2 ** attempt`, which waits up to 200, 400 and 800 ms, while its text promised 100, 200 and 400 ms. The example now uses `100 * 2 ** (attempt - 1)`. Its example with `fetch`, and the one of `async.timeout`, now throw when `response.ok` is `false`: `fetch` resolves even on an HTTP error, so a 500 was never retried.
- The reference of `async.mapLimit` advised `concurrency: items.length` for no limit, which throws a `RangeError` when `items` is empty. It now advises `Math.max(items.length, 1)`.
- The reference said that every function of `delay` and `async` removes its `abort` listener when its work ends. `async.debounce` and `async.throttle` keep it until the signal aborts: `cancel()` and `flush()` don't remove it. The code doesn't change; the reference now says so.
- `is.assert` uses the default message when a `message` function returns `null`, as for `undefined`, and converts any other value to a string, as `404` to `"404"`. The reference mentioned only `undefined`.
- The sizes in `FUNCTIONS.md` of `math` and `async` imported from the package root were out of date: with esbuild, they are 8.9 KB and 6.5 KB minified (3.3 KB and 2.2 KB gzipped), not 7.2 KB and 3.9 KB. A `sleep` call bundled with Rollup takes 0.26 KB, not 0.25 KB.
- Examples: the one of `cancel()` and `signal` of `delay.fixedDelay` now calls `cancel()`; the ones that catch an error, of `async.timeout`, `math.meanDecimal` and `math.meanBinary`, pass on the errors they don't expect, instead of hiding them; and the ones of `async.debounce` and `async.throttle` show the times they print as approximate.

## [0.3.4] - 2026-12-03

This release adds a documentation site. The code of the package is the same as in 0.3.3. It contains no breaking changes, so a caret range such as `^0.3.0` includes it.

### Added

- A documentation site, at [thainanluiz.github.io/TSSuper](https://thainanluiz.github.io/TSSuper/), with search: getting started, the functions and their conventions, runtime support, the versioning policy, migration notes, the reference of each module, the examples of each function and this changelog. It shows the latest release, and it is built from the same files as the README, `FUNCTIONS.md` and `docs/`, so it says nothing that they don't.

## [0.3.3] - 2026-12-03

This release makes `math.sumDecimal`, `math.meanDecimal` and `math.medianDecimal` faster with short arrays, with the same results. It contains no breaking changes, so a caret range such as `^0.3.0` includes it.

### Changed

- `math.sumDecimal` and `math.meanDecimal`, and `math.medianDecimal` with an even number of values, are faster with short arrays. Every call paid a fixed cost, the same for one value as for a million, which took most of the time of a call with a few values. Most of that cost is gone. The results don't change.

## [0.3.2] - 2026-12-03

This release adds the `is` module, with the type guards `isDefined`, `isNonNullable`, `isArray` and `isPlainObject` and the `assert` function. It contains no breaking changes, so a caret range such as `^0.3.0` includes it.

### Added

- A new module, `is`, from `@thainanluiz/tssuper/is` or as `is` from the package root, with four type guards and an `assert` function. A type guard checks a value whose type TypeScript doesn't know, such as the result of `JSON.parse`, returns `true` or `false`, and narrows the type of the value when it returns `true`. The guards accept any value and never throw, and cover the cases where the built-in checks fall short: `isDefined` and `isNonNullable` keep the values that aren't `undefined`, or `null` either, also as a callback of `filter`; `isArray` narrows to `unknown[]` instead of the `any[]` of `Array.isArray`; and `isPlainObject` tells an object made by `{}` or `JSON.parse` from arrays, dates, class instances and other objects. `assert(value, message?)` throws an `Error` named `AssertionError` when `value` is falsy, and otherwise narrows like an `if`, for the rest of the scope; the message can be a function, called only when the check fails. The [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#is) explains narrowing, and when to use a guard instead of `typeof`, `Array.isArray` or `instanceof`. See the [reference of `is`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/is.md).

## [0.3.1] - 2026-12-03

This release adds `debounce` and `throttle` to the `async` module. It contains no breaking changes, so a caret range such as `^0.3.0` includes it.

### Added

- `async.debounce({ callback, ms, leading?, trailing?, maxWait?, signal? })` and `async.throttle({ callback, ms, leading?, trailing?, signal? })` make a function run less often when something calls it many times, such as typing in a search box or scrolling. `debounce` runs `callback` once the calls stop for `ms` milliseconds, with the arguments of the last call, as the `debounce` of lodash does, including `leading`, `trailing` and `maxWait`. `throttle` runs it at most once every `ms` milliseconds and, unlike the `throttle` of lodash, never twice less than `ms` apart. The function they return takes the same arguments and `this` as `callback`, returns `undefined`, and has `cancel()`, `flush()` and `pending()`. The input is checked with documented errors, and a `signal` turns the function off. As in lodash, an error thrown by a delayed call becomes an uncaught exception, and a promise returned by `callback` is not awaited: handle errors inside `callback`. The [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#limiting-how-often-a-function-runs) explains when to use each. See the reference of [`debounce`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/async.md#debounce) and [`throttle`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/async.md#throttle).

## [0.3.0] - 2026-12-03

This release contains one breaking change, marked **Breaking** below: `math.sum`, `math.mean` and `math.median`, deprecated in 0.2.3, are removed. Each is replaced by two functions that say which values they compute with. `math.sumDecimal`, `math.meanDecimal` and `math.medianDecimal` read each number by its decimal value, as JavaScript prints it, for values that people type, such as prices: `sumDecimal([0.1, 0.2])` is `0.3`. `math.sumBinary`, `math.meanBinary` and `math.medianBinary` compute with the stored binary values, for values that come from calculations, and give the same results as the functions they replace, so renaming `sum` to `sumBinary`, `mean` to `meanBinary` and `median` to `medianBinary` changes no result. A caret range on 0.2 doesn't include 0.3.0 (`^0.2.0` matches only 0.2.x versions), so update the range yourself:

```sh
npm install @thainanluiz/tssuper@^0.3.0
```

### Added

- `math.sumDecimal(values)` and `math.meanDecimal(values)` compute with the decimal value of each number, as JavaScript prints it, the way `math.round` reads it: the exact sum and the exact mean of those values, each rounded once. Use them for values that people type, read or copy in decimal, such as prices, grades or amounts from a form or a CSV file: `sumDecimal([0.1, 0.2])` is `0.3`, `sumDecimal([19.99, 5.01, 0.1])` is `25.1` and `meanDecimal([7.1, 8.2])` is `7.65`, where `sumBinary` and `meanBinary` give `0.30000000000000004`, `25.099999999999998` and `7.6499999999999995`. They take the same input and throw the same errors as the other statistics functions. A number that is already off when it arrives, because it came from a calculation, stays off: `1.1 * 3` is `3.3000000000000003`, so `sumDecimal([1.1 * 3, 0.1])` is `3.4000000000000004`; round such values with `math.round` first. The [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary) explains when to use each. See the reference of [`sumDecimal`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/math.md#sumdecimal) and [`meanDecimal`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/math.md#meandecimal).
- `math.medianDecimal(values)` returns the middle value of an array of numbers, in numeric order, unchanged, or, for an even length, the midpoint of the decimal values of the two in the middle, as JavaScript prints them, rounded once: `medianDecimal([0.1, 0.2])` is `0.15`, where `medianBinary` gives `0.15000000000000002`. With an odd length, it gives the same result as `medianBinary`. Like `sumDecimal` and `meanDecimal`, it is for values typed in decimal, and a value already off from a calculation stays off. It takes the same input and throws the same errors as the other statistics functions. See the [reference](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/math.md#mediandecimal).
- `math.sumBinary(values)`, `math.meanBinary(values)` and `math.medianBinary(values)` compute with the stored binary values of the numbers: the exact sum, the exact mean and, for an even length, the exact midpoint of the two values in the middle, each rounded once, as the standard `Math.sumPrecise` does for a sum. They do what `math.sum`, `math.mean` and `math.median` did, under names that say so, with the same input, results and error messages. Use them for values that come from calculations, such as scientific or statistical data: they lose nothing, so `sumBinary([1e16, 1, -1e16])` is `1` and the six probabilities of a die, `1 / 6` each, add up to `1`, where adding the numbers one by one gives `0` and `0.9999999999999999`. With values typed in decimal, they keep the tiny errors of binary: `sumBinary([0.1, 0.2])` is `0.30000000000000004`. The [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary) explains when to use them. See the reference of [`sumBinary`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/math.md#sumbinary), [`meanBinary`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/math.md#meanbinary) and [`medianBinary`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/math.md#medianbinary).

### Removed

- **Breaking:** `math.sum`, `math.mean` and `math.median`, deprecated in 0.2.3, are removed, from the `math` namespace and from the named exports of `@thainanluiz/tssuper/math`. Each is replaced by a decimal function, for values typed in decimal, such as prices, and a binary function, with the same results:
  - replace `math.sum` with `math.sumDecimal` or `math.sumBinary`;
  - replace `math.mean` with `math.meanDecimal` or `math.meanBinary`;
  - replace `math.median` with `math.medianDecimal` or `math.medianBinary`.

  The binary functions take the same input and throw the same errors as the functions they replace, so renaming the call keeps every result. The decimal ones give the results people expect from the values they typed: `sumDecimal([0.1, 0.2])` is `0.3`, where `sum` gave `0.30000000000000004`. The [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary) explains which one to choose. A caret range such as `^0.2.0` doesn't include 0.3.0, so update the range when you upgrade.

## [0.2.3] - 2026-12-02

This release deprecates `math.sum`, `math.mean` and `math.median`, which 0.3.0 replaces and removes, and tests the package on Bun, Deno and browsers as well as Node.js. It contains no breaking changes, so a caret range such as `^0.2.0` includes it.

### Changed

- The runtimes the package supports are now tested in CI, not only Node.js. Besides the whole test suite on Node.js 22, 24 and 26, CI runs conformance checks on the packed package in Bun 1.4.4 and Deno 2.9.8, with `import` and `require`, and in a page in Chrome, on Linux, and in Firefox and WebKit (the engine of Safari), on macOS, from a bundle and from an import map. The checks call every function, compare exact error messages, and check what can differ between runtimes, such as real timers, aborting, `crypto` and the exact results of `math.sum` and `math.mean`. The code doesn't change. The [README](https://github.com/thainanluiz/TSSuper/blob/main/README.md#runtime-support) now also declares the minimum browser versions the code needs, Chrome and Edge 98, Firefox 97 and Safari 15.4, as expected to work but not tested. Dropping a tested runtime, or raising one of these minimum versions, is now a breaking change, and testing a new runtime is not (see the [versioning policy](https://github.com/thainanluiz/TSSuper/blob/main/docs/versioning.md#supported-runtimes)).

### Deprecated

- `math.sum`, `math.mean` and `math.median`. They keep working, with the same results and error messages, but they compute with the binary values of the numbers, and that surprises with values typed by people: `sum([0.1, 0.2])` is `0.30000000000000004`, `sum([19.99, 5.01, 0.1])` is `25.099999999999998` where adding the numbers one by one gives `25.1`, and `mean([0.1, 0.2])` and `median([0.1, 0.2])` are `0.15000000000000002`. Version 0.3.0 replaces them, with `sumDecimal` and `meanDecimal` for the decimal values, as JavaScript prints them, `sumBinary` and `meanBinary` for the binary values, as these functions do today, and a replacement for `median`, and removes them. Until then, keep amounts of money in integer cents, or round the result with `math.round`. The [deprecation policy](https://github.com/thainanluiz/TSSuper/blob/main/docs/versioning.md#deprecation) explains what deprecated means.

### Fixed

- The documentation of `math.sum` and `math.mean` suggested that they avoid the rounding errors of decimal values, with `[0.1, 0.2, 0.3]` giving `0.6` and `0.2`, where adding the numbers one by one gives `0.6000000000000001`. Those examples work only because the errors cancel out. The functions add the binary values exactly, as `Math.sumPrecise` does, so they keep the errors of decimal values: `sum([0.1, 0.2])` is `0.30000000000000004`. The functions didn't change. The README, the API reference and the examples now say so, and the entries of 0.2.1 should be read with this in mind.

## [0.2.2] - 2026-12-01

This release adds a third module, `async`, for work that can fail, take too long or need to run many times: `async.retry`, `async.timeout` and `async.mapLimit`. It contains no breaking changes, so a caret range such as `^0.2.0` includes it.

### Added

- The `async` module, for asynchronous work. Import its functions and types by name from the new subpath `@thainanluiz/tssuper/async`, as in `import { retry } from "@thainanluiz/tssuper/async"`. The package root also exports it as the `async` namespace. `async` is a valid name for an import or a variable, but `async.retry(...)` is easy to misread next to the `async` keyword, so the documentation imports by name from the subpath. Its functions accept a `signal`, with the [same rules](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal) as in `delay`, and pass a signal of their own to the work they run, so that the work can stop too. `async.AbortSignalLike`, the type of `signal`, has the same shape as `delay.AbortSignalLike`, so one signal fits both.
- `async.retry(fn, options?)` calls `fn` until it succeeds, up to `attempts` calls in total (3 by default), and returns a promise of its result. `fn` receives the number of the call, starting at 1, and a signal that aborts, with the same reason, when the `signal` option aborts, to pass on to the work, as in `fetch(url, { signal })`. A throw or a rejected promise counts as a failed call. After a failure it waits `delay` milliseconds, 0 by default, before the next call. `delay` can also be a function that gets the number of the failed call and its error, for exponential backoff with jitter, which `retry` doesn't add by itself; the reference shows how. `shouldRetry(error, attempt)` can stop at an error that another call won't fix. When the calls run out, or `shouldRetry` returns `false`, the promise rejects with the error of the last call, as it came, not wrapped. Aborting `signal` stops it at once, during a call or a wait, and rejects the promise with the abort reason. It returns only the promise, with no `cancel()`: stop it with the signal. Its options have the type `async.RetryOptions`, the argument of a `delay` function `async.RetryContext`, and the signal passed to `fn` `async.TaskSignal`, which is the `AbortSignal` type of the DOM or Node.js typings when a project has them, so `fetch` accepts it without a cast. See its [reference](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/async.md#retry).
- `async.timeout({ task, ms, signal? })` runs `task` with a time limit: it returns a promise of the result of `task`, which rejects if `task` takes more than `ms` milliseconds, a positive number up to 2147483647, as in `delay`. `task` is a function that receives a signal, and that signal aborts when the time runs out, so work that takes it stops too: `timeout({ task: (signal) => fetch(url, { signal }), ms: 5000 })` aborts the request after 5 seconds. Only a function is accepted: for a promise you already have, pass `task: () => promise`, and `timeout` then stops waiting for it, but the work goes on. When the time runs out, the promise rejects with an `Error` named `TimeoutError` and the message `This operation timed out after 5000 ms`, which is also the reason of the signal of `task`. Checking `error.name === "TimeoutError"` also matches the `DOMException` of `AbortSignal.timeout()`. Whatever settles first wins: a result of `task` that comes after the time is up is ignored, and a late rejection doesn't become an unhandled rejection. Aborting the `signal` option rejects the promise with the abort reason and aborts the signal of `task` with it. Combined with `async.retry`, each attempt gets its own time limit: `retry(() => timeout({ task: (signal) => fetch(url, { signal }), ms: 5000 }), { attempts: 3 })`. Its props have the type `async.TimeoutProps`. See its [reference](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/async.md#timeout).
- `async.mapLimit({ items, callback, concurrency, signal? })` calls `callback` for each item of `items`, with at most `concurrency` calls running at a time, and returns a promise of their results, in the order of `items`, not in the order the calls finish. It starts the first calls at once, and the next one whenever a call ends. `callback` receives the item, its index and a signal to pass on to the work, as in `fetch(url, { signal })`. The first call that throws or rejects makes the promise reject with that error, as it came, and no other item starts. The calls already running go on, unless they use their signal, which aborts with that error as its reason; their results and rejections are ignored. Aborting the `signal` option does the same, with the abort reason. `items` must be an array, as in `math.sum`: spread a `Set` or another iterable into one first. An empty array gives `[]`. Its props have the type `async.MapLimitProps`. See its [reference](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/async.md#maplimit).

## [0.2.1] - 2026-11-30

This release adds seven functions to `math` and deprecates `math.formatNumber` in favor of the new `math.round`. It contains no breaking changes, so a caret range such as `^0.2.0` includes it. The new functions, and the types of their props and options, are part of the `math` namespace of the package root and are also exported by name from `@thainanluiz/tssuper/math`. `round`, `clamp`, `sum`, `mean` and `median` take their value directly, as `delay.sleep` does, and `round` and `clamp` take an options object after it. The [reference of `math`](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/math.md) lists the error messages and edge cases of each function.

### Added

- `math.randomFloat(props?)` returns a random number from `min` up to, but not including, `max`, so `randomFloat({ min: 18, max: 26 })` can return `18` but never `26`. `min` defaults to 0 and `max` to 1, so `randomFloat()` returns a number in the same range as `Math.random()`, and a `min` above 1 without a `max`, as in `randomFloat({ min: 5 })`, throws a `RangeError`. When `min` equals `max`, it returns `min`. Like `math.randomInt`, it uses `Math.random()`, so it is not suitable for passwords, tokens, keys or other security-sensitive values. Its props have the type `math.RandomFloatProps`. See its [reference](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/math.md#randomfloat).
- `math.secureRandomInt(props?)` returns a random integer from `min` to `max`, both inclusive, like `math.randomInt`, with the same props, defaults (0 and 10), limits and error messages for invalid input, but drawn from `crypto.getRandomValues()`, the runtime's cryptographically secure random number generator, instead of `Math.random()`. Every integer in the range is equally likely: a value that would favor some integers is drawn again (rejection sampling). Use it where someone could gain by predicting the result, such as drawing a raffle winner or picking a verification code. A result has at most 53 bits of randomness, too few for tokens and keys: for those, use `crypto.randomUUID()` or `crypto.getRandomValues()` directly. It reads `crypto` from `globalThis` each time it is called, so it works with a polyfill installed after the import. Node.js 22 and later, Deno, Bun and browsers provide it, and a runtime without it makes `secureRandomInt` throw an `Error`, after the props are validated. It also throws an `Error` if `crypto.getRandomValues()` keeps returning values it can't use, which only a broken or replaced generator does. Its props have the type `math.SecureRandomIntProps`. See its [reference](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/math.md#securerandomint).
- `math.round(value, options?)` rounds a number to `decimalPlaces` decimal places, from 0 to 100 and 0 by default, so `round(2.5)` returns `3` and `round(1.005, { decimalPlaces: 2 })` returns `1.01`. Halves are rounded away from zero, also below zero: `round(-2.5)` returns `-3`, where `Math.round(-2.5)` returns `-2`. The number is rounded by its decimal value, as JavaScript prints it, not by its binary value, which is why `1.005` becomes `1.01` where `(1.005).toFixed(2)` gives `"1.00"`. This is the rounding of `math.formatNumber`, which it replaces (see Deprecated below). The result is a number, so trailing zeros are not kept, and it is never `-0`. `NaN` and `Infinity` throw a `RangeError`, where `Math.round` returns them. Its options have the type `math.RoundOptions`. See its [reference](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/math.md#round).
- `math.clamp(value, options?)` limits a number to a range: it returns `min` if `value` is below it, `max` if `value` is above it, and `value` otherwise, so `clamp(150, { min: 0, max: 100 })` returns `100`. Both bounds are inclusive and optional: an omitted `min` doesn't limit the value from below, and an omitted `max` doesn't limit it from above, so `clamp(value, { min: 0 })` only keeps it from going below 0. Any number is accepted, including `Infinity`, except `NaN`: where `Math.min` and `Math.max` would return `NaN`, `clamp` throws a `RangeError`, and so does a `min` greater than `max`. Its options have the type `math.ClampOptions`. See its [reference](https://github.com/thainanluiz/TSSuper/blob/main/docs/api/math.md#clamp).
- `math.sum(values)` returns the sum of an array of numbers: the exact sum, rounded once to the nearest number. So `sum([0.1, 0.2, 0.3])` returns `0.6`, where adding the numbers one by one, as `reduce` does, gives `0.6000000000000001`. This is the result of the standard `Math.sumPrecise`, which not every runtime has yet, except that `sum` never returns `-0`: `sum([])` and `sum([-0, -0])` return `0`. A partial sum too large for a number doesn't change the result, so `sum([1e308, 1e308, -1e308])` returns `1e308`; only when the exact sum itself rounds above `Number.MAX_VALUE` is the result `Infinity`, or `-Infinity` below `-Number.MAX_VALUE`, as in `sum([Number.MAX_VALUE, Number.MAX_VALUE])`. It accepts only arrays: typed arrays, sets and other iterables throw a `TypeError`, so spread them into an array first, as in `sum([...set])`. Every element must be a finite number: `NaN`, `Infinity` or a value that isn't a number throws, with a message that gives its index. See its [reference](https://github.com/thainanluiz/TSSuper/blob/v0.2.1/docs/api/math.md#sum).
- `math.mean(values)` returns the arithmetic mean of an array of numbers: the exact mean, rounded once to the nearest number. So `mean([0.1, 0.2, 0.3])` returns `0.2`, where dividing the sum by the length gives `0.20000000000000004` after adding the numbers one by one, and `0.19999999999999998` after `math.sum`. The mean of finite numbers is always finite, even when their sum is too large for a number: `mean([Number.MAX_VALUE, Number.MAX_VALUE])` returns `Number.MAX_VALUE`. It never returns `-0`. `mean([])` throws a `RangeError`, since an empty array has no mean. It accepts the same input as `math.sum`: only an array whose elements are all finite numbers. See its [reference](https://github.com/thainanluiz/TSSuper/blob/v0.2.1/docs/api/math.md#mean).
- `math.median(values)` returns the median of an array of numbers: the middle value in numeric order or, for an even length, the exact midpoint of the two middle values, rounded once, so `median([10, 9, 1, 2])` returns `5.5`. It sorts a copy by value, so the array passed in is not changed, unlike `sort()`, which changes the array and, without a comparator, sorts numbers as text: `[10, 9, 1, 2].sort()` gives `[1, 10, 2, 9]`. The midpoint never overflows: `median([Number.MAX_VALUE, Number.MAX_VALUE])` returns `Number.MAX_VALUE`. It never returns `-0`. `median([])` throws a `RangeError`, and it accepts the same input as `math.sum`. See its [reference](https://github.com/thainanluiz/TSSuper/blob/v0.2.1/docs/api/math.md#median).

### Changed

- With esbuild, importing `math` from the package root adds about 7.2 KB minified (2.6 KB gzipped) to a bundle, up from 1.9 KB in 0.2.0: esbuild keeps every function of a module used from the root, and `math` now has nine functions. Import from `@thainanluiz/tssuper/math` instead to keep only the functions you use, from 0.5 to 2.4 KB minified for one function. Rollup keeps only the functions you use from the root too.

### Deprecated

- `math.formatNumber` and the type of its props, `math.FormatNumberProps`: use `math.round(number, { decimalPlaces })`, which returns the same result for every input `formatNumber` accepts. `formatNumber` keeps working, with the same results and error messages, and will be removed in a future breaking release, not before 1.0.0. Its error messages differ from those of `round`, so update code that matches them when it moves to `round`. Editors show its name struck through. The [deprecation policy](https://github.com/thainanluiz/TSSuper/blob/main/docs/versioning.md#deprecation) explains what deprecated means.

### Fixed

- `math.RandomIntProps` accepts `undefined` in `min` and `max` with TypeScript's `exactOptionalPropertyTypes`, as the function always did and its documentation says: an omitted bound and one set to `undefined` both take the default. Passing an optional value on, as in `randomInt({ min: options.min })` with `options.min` typed `number | undefined`, used to fail to compile with that setting. Nothing changes at run time.

## [0.2.0] - 2026-11-30

This release contains two breaking changes, marked **Breaking** below. They affect code that uses the `math` or `delay` namespace of the package root as a plain object in an ES module, such as `math.hasOwnProperty("randomInt")`, and installing the package on a Node.js version older than 22. Code that only calls the functions, on Node.js 22 or later, needs no change. A caret range on 0.1 doesn't include 0.2.0 (`^0.1.0` matches only 0.1.x versions), so update the range yourself:

```sh
npm install @thainanluiz/tssuper@^0.2.0
```

### Added

- Subpath imports: `@thainanluiz/tssuper/math` and `@thainanluiz/tssuper/delay` export each module's functions and types by name, for example `import { randomInt, type RandomIntProps } from "@thainanluiz/tssuper/math"` or `const { fixedDelay } = require("@thainanluiz/tssuper/delay")`. They work with ES modules, CommonJS and TypeScript, including TypeScript's legacy `node` (`node10`) module resolution. They give the same functions and types as the namespaces of the package root (`math.randomInt === randomInt`), so importing from both doesn't duplicate any code. Tools that ignore the `exports` field, such as webpack 4, can't resolve the subpaths and can keep using the root.
- Bundlers can drop the functions you don't use (tree shaking). With 0.1.0, any import kept all four functions in the bundle: about 3.5 KB minified, 1.4 KB gzipped. Measured with esbuild and Rollup, in minified ES module bundles:
  - From a subpath, the bundle keeps only the functions you import: 0.7 to 1.7 KB minified (0.4 to 0.8 KB gzipped) for one function, with both bundlers. Rollup can drop even more: a `sleep` call without options takes 0.25 KB.
  - From the root, Rollup also keeps only the functions you use. esbuild keeps every function of the modules you use, 1.8 to 3.0 KB minified (0.85 to 1.2 KB gzipped) for one module, and drops the other module.
- `delay.sleep(ms, options?)` waits `ms` milliseconds and returns a promise that resolves with `undefined`, for example `await delay.sleep(500)`. It validates `ms` with the same rules and message as `delay.fixedDelay`, so `sleep(0)` throws a `RangeError`, and it can be stopped with an abort signal: `sleep(5000, { signal })`. It is the first function that takes its only required value directly, with the options in an object after it. An `options` value that is not an object throws `TypeError: options must be an object if defined`. For `cancel()`, `breakAt` or the elapsed time, use `delay.fixedDelay`.
- `delay.sleep`, `delay.fixedDelay` and `delay.fixedRepeater` accept an optional `signal`, such as `controller.signal` from an `AbortController`, to stop them early. Calls without `signal` behave as before.
  - When the signal aborts, the timers are cleared and the promise rejects with `signal.reason`, the value passed to `controller.abort(reason)`, as `fetch` does. `cancel()` still resolves the promise: use it to stop without an error.
  - If the signal is already aborted when the function is called, the function doesn't throw: it returns a promise that is already rejected with the reason, without starting a timer. `fixedRepeater` then never calls the callback.
  - A signal without a `reason`, as in some old runtimes and polyfills, makes the promise reject with an `Error` named `AbortError` and the message `This operation was aborted`.
  - `fixedRepeater` rejects as soon as the signal aborts, even while the promise of a call is pending, whose result is then ignored. The number of calls made is lost; `cancel()` resolves with it.
  - The listener added to the signal is removed whenever the work ends, however it ends, so one long-lived signal can be passed to any number of calls.
  - A `signal` that is not an abort signal, such as `null` or the `AbortController` itself, throws `TypeError: signal must be an AbortSignal if defined`. It is checked after the other props, so an input that already failed still fails with the same error.
- `delay.AbortSignalLike`, the type of `signal`: an object with a boolean `aborted`, an optional `reason` and the `addEventListener` and `removeEventListener` methods. The `AbortSignal` of browsers, Node.js, Deno and Bun fits it, and TypeScript code that uses it needs neither the DOM nor the Node.js typings. `signal` is typed `AbortSignalLike | undefined`, so an optional signal can be passed on with `exactOptionalPropertyTypes`, as in `{ signal: options.signal }`. `delay.SleepOptions` is the type of the options of `sleep`. `sleep`, `AbortSignalLike` and `SleepOptions` are also exported by name from `@thainanluiz/tssuper/delay`.

### Changed

- **Breaking:** when the package is loaded as an ES module without a bundler (`import` in Node.js, Deno or Bun), the `math` and `delay` namespaces of the package root are module namespace objects, the kind of object that `import * as math from "..."` creates. They used to be plain objects. Calling and reading their functions, destructuring them, spreading them, `Object.keys` and the `in` operator work as before. What changes:
  - They have no prototype, so `math.hasOwnProperty("randomInt")` throws, and so do `String(math)` and `` `${math}` ``. `Object.prototype.toString.call(math)` returns `[object Module]` instead of `[object Object]`.
  - They can't be extended: adding a property to them throws a `TypeError` (ES modules always run in strict mode).

  With CommonJS (`require`), `math` and `delay` are still plain objects, with the same enumerable properties as before. With a bundler, the bundler creates the namespace objects and its own rules apply. Code that only calls the functions, such as `math.randomInt()`, needs no change. To upgrade, use `Object.hasOwn(math, "randomInt")` or `"randomInt" in math` instead of `math.hasOwnProperty("randomInt")`, and copy the namespace to get a plain object you can extend: `const myMath = { ...math }`.
- **Breaking:** the package declares the oldest Node.js version it supports in `engines`: `"node": ">=22"`. CI tests Node.js 22, 24 and 26. The code is unchanged, but some package managers check the field when they install the package. On an older Node.js, npm and pnpm still install it, with at most a warning, but refuse to when `engine-strict` is set. Yarn 1 refuses to install it unless run with `--ignore-engines`. Yarn 4 and Bun don't check the field. To upgrade, use Node.js 22 or later; older versions were never tested.
- The reference of each function and type is generated from the source code with TypeDoc, in [`docs/api`](https://github.com/thainanluiz/TSSuper/tree/main/docs/api). The API reference, [`FUNCTIONS.md`](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md), now explains importing and the conventions and links to it. The type declarations include the same documentation, with examples and the version that added each function and type, so editors show it on hover.

## [0.1.0] - 2026-11-30

This release contains breaking changes. They are marked **Breaking** below, and the [migration guide](https://github.com/thainanluiz/TSSuper/blob/main/docs/migration/0.1.0.md) shows each one with code before and after.

### Changed

- **Breaking:** the `exports` map only exposes the package root and `./package.json`. Deep imports such as `@thainanluiz/tssuper/dist/index.js` no longer resolve; import from `@thainanluiz/tssuper` instead. Node.js ESM consumers now get the ESM build and its matching type declarations.
- **Breaking:** `math.formatNumber` rounds half away from zero based on the decimal value, so the result changes for some inputs whose binary representation is inexact: `formatNumber({ number: 1.005, decimalPlaces: 2 })` now returns `1.01` (previously `1`). It never returns `-0` (`-0.001` with 2 decimal places now returns `0`). `decimalPlaces` above `100` now throws `RangeError: decimalPlaces must be at most 100` instead of the `RangeError` thrown by `toFixed` (`toFixed() digits argument must be between 0 and 100` in V8).
- **Breaking:** stricter input validation. These inputs used to be accepted and now throw a `RangeError`:
  - `delay.fixedDelay`: `ms` or `breakAt` set to `NaN` or above `2147483647`. Such an `ms`, or a `breakAt` above the limit, used to end the delay after ~1 ms; a `NaN` `breakAt` was ignored.
  - `delay.fixedRepeater`: `ms` set to `NaN` or above `2147483647`, and `times` set to `NaN`, `Infinity`, a number that is not an integer, or an integer above `9007199254740991` (`Number.MAX_SAFE_INTEGER`). `NaN` and `Infinity` used to repeat forever, and so did, in practice, integers above that limit, which the call count could not reach exactly; `2.5` ran 3 times.
- **Breaking:** error messages changed:
  - `ms must be a positive number` is now `ms must be a positive number (at most 2147483647)` (`fixedDelay` and `fixedRepeater`).
  - `breakAt must be a positive number if defined` is now `breakAt must be a positive number if defined (at most 2147483647)` (`fixedDelay`).
  - `times must be a positive number` is now `times must be a positive integer (at most 9007199254740991)` (`fixedRepeater`).
- **Breaking:** validation errors are thrown as `TypeError` or `RangeError` instead of `Error`. A `TypeError` means a value has the wrong type, such as `"1000"`, `null` or a missing required property. A `RangeError` means the type is right but the value is not allowed, such as a number out of range, `NaN`, a fraction where an integer is required, or `min` greater than `max`. Messages are unchanged apart from the changes listed in the other entries, and a message that describes both requirements is used with both classes: `fixedDelay({ ms: "1000" })` throws a `TypeError` and `fixedDelay({ ms: -1 })` throws a `RangeError`, both with `ms must be a positive number (at most 2147483647)`. Both classes extend `Error`, so `instanceof Error` checks keep working; update code that checks `error.name === "Error"` or `error.constructor === Error`. To tell a bad value apart from a value of the wrong type, check `error instanceof RangeError`.
- **Breaking:** every function checks that its argument is an object before reading it, and throws `TypeError: props must be an object` otherwise (`props must be an object if defined` for `math.randomInt`, whose argument is optional). `null`, primitives such as numbers and strings, arrays and functions are rejected, and so is a missing argument (`undefined`), except for `randomInt`. Any other object is accepted, including class instances and objects without a prototype. Previously, `null` and a missing argument threw the engine's own `TypeError` from destructuring, whose text differs between engines. Other values were read as if they were objects, so the error named the first property instead: `fixedDelay(1000)` threw `ms must be a positive number`, `fixedRepeater(() => {})` threw `callback must be a function`, and `randomInt([1, 6])` threw `min and max must be numbers`. To upgrade, pass the options as an object, for example `fixedDelay({ ms: 1000 })`.
- **Breaking:** `math.randomInt` only accepts safe integers for `min` and `max` (from `-9007199254740991` to `9007199254740991`, the values of `Number.MIN_SAFE_INTEGER` and `Number.MAX_SAFE_INTEGER`), and `max - min` must be at most `9007199254740991`. Larger values used to give wrong results: `{ min: -Number.MAX_VALUE, max: Number.MAX_VALUE }` returned `Infinity` or `NaN`, `{ min: -Number.MAX_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER }` only returned odd numbers, and `{ min: 0, max: 2 ** 53 }` never returned `2 ** 53`. The error messages changed:
  - `min and max must be numbers`, `min and max must be finite numbers` and `min and max must be integers` are replaced by one message per property: `min must be a safe integer (between -9007199254740991 and 9007199254740991)`, and the same for `max`. It is a `TypeError` when the value is not a number and a `RangeError` otherwise.
  - A range that is too wide throws `RangeError: max - min must be at most 9007199254740991`.
  - When a bound is omitted, the errors that compare `min` and `max` say which default was used: `{ min: 15 }` throws `min must be less than or equal to max (max defaults to 10)`, and `{ max: -5 }` throws `min must be less than or equal to max (min defaults to 0)`. `max - min must be at most 9007199254740991` gets the same ` (max defaults to 10)` suffix when `max` is omitted.
  - To upgrade, keep `min` and `max` within the safe integer range, and update code that matches the old messages.
- **Breaking:** `delay.fixedRepeater` waits for callbacks that return a promise, so calls no longer overlap:
  - Calls keep a fixed rhythm: each one starts `ms` after the previous one started. If the previous call returned a promise or another thenable (an object with a `then` method) that has not settled by then, the next call starts as soon as it settles. The timing changes only when a callback's promise takes longer than `ms`; synchronous callbacks keep the same timing. With `ms: 500` and a promise that takes 700 ms, calls now start at about 500, 1200 and 1900 ms instead of 500, 1000 and 1500 ms.
  - The returned promise resolves once the promise of the last call settles; it used to resolve as soon as the last call returned. If a callback promise never settles, the repeater waits forever; call `cancel()` to stop it.
  - A rejected callback promise stops the repetitions and rejects the returned promise. It used to be an unhandled rejection, which crashes Node.js by default; where the process survived, the repetitions went on and the returned promise resolved as if every call had succeeded.
  - The `then` method of a returned thenable is now called. A lazy thenable returned without `await`, such as a query builder, used to be discarded without running and now runs.
  - `cancel()` still resolves the returned promise right away. A callback promise still pending is not awaited, and its result is ignored, even if it rejects.
  - To upgrade, handle rejections of the returned promise. If calls need to overlap as before, start the work without returning its promise and handle its errors in the callback, for example `callback: () => { work().catch(handleError); }` (with braces, the callback returns nothing).
- **Breaking:** `delay.fixedDelay` types its promise from `returnElapsed`: `Promise<number>` when it is `true`, `Promise<void>` when it is `false`, `undefined` or omitted, and `Promise<number | void>` when it is a `boolean` known only at run time or the argument is typed as `FixedDelayProps` (previously always `Promise<number | void>`). Where the type is now `Promise<void>`, the value was always `undefined`, but TypeScript no longer lets code test it: `fixedDelay({ ms: 100 }).promise.then((elapsed) => elapsed ?? 0)` fails to compile with `An expression of type 'void' cannot be tested for truthiness`. To upgrade, remove the test, or pass `returnElapsed: true` if you need the elapsed time.
- `math.randomInt` returns uniformly distributed integers for ranges of more than 4294967296 (2^32) values. In such ranges the results used to be biased, more so the wider the range, up to some integers being twice as likely as others; on engines whose `Math.random()` has 52 bits of precision, some integers could never be returned. These draws now call `Math.random()` at least twice, so they give different results for the same `Math.random()` values. Ranges of up to 2^32 values are unchanged: `Math.random()` is called once and the result is exactly the same as before.
- The license changed from GPL-3.0-only to MIT. Versions 0.0.12 and earlier were released under GPL-3.0-only.
- `delay.fixedRepeater` types its promise as `Promise<number>` (previously `Promise<number | void>`).
- The package contents are now declared with the `files` field: the `dist` folder plus the files npm always includes, such as `README.md` and `LICENSE`.

### Removed

- The unused `ulid` runtime dependency. The package has no runtime dependencies.

### Fixed

- `math.randomInt`: the documented default range `{ min: 0, max: 10 }` now works. `randomInt()` and `randomInt({})` used to throw; `min` and `max` are now optional in `RandomIntProps`.
- `delay.fixedDelay`: the pending `breakAt` timer is cleared when the delay ends, so it no longer keeps a Node.js process running.
- `delay.fixedRepeater`: if the callback throws, the repetitions stop and the promise rejects with that error. Previously the error escaped as an uncaught exception, which crashes Node.js by default; where the process survived, the interval kept running without counting the failed call, so a callback that always threw never let the promise settle. If the callback calls `cancel()` and then throws, `cancel()` wins: the promise resolves and the error is ignored (it used to escape as an uncaught exception).
- `delay.fixedRepeater`: when `cancel()` is called from inside the callback, the promise resolves with the number of calls made, including the current one. It used to resolve with one less (`0` when cancelled during the first call). Thanks to [@OpenDeernet](https://github.com/OpenDeernet) ([#41](https://github.com/thainanluiz/TSSuper/pull/41)).

## [0.0.12] - 2024-07-10

This version was published to npm without a version commit or a changelog entry. This entry was reconstructed from the published package, which matches commit `c4dd5bc`.

### Added

- `delay.fixedRepeater`: calls a callback a fixed number of times (`times`), waiting `ms` milliseconds before each call. It returns `{ promise, cancel }`, and the promise resolves with the number of calls made.
- Source maps in the published package.

### Changed

- `math.randomInt` checks that `min` and `max` are finite and throws `min and max must be finite numbers` otherwise.
- `math.formatNumber` checks that `number` is finite (`number must be a finite number`) and that `decimalPlaces` is not negative (`decimalPlaces must be non-negative`).

## [0.0.11] - 2024-07-10

The changes in this version were not recorded. Earlier editions of this changelog listed `fixedRepeater` under this version, but it first shipped in 0.0.12.

## [0.0.10] - 2024-07-10

### Added

- `delay` module with `delay.fixedDelay`: waits a fixed number of milliseconds (`ms`) and returns `{ promise, cancel }`. The optional `breakAt` ends the delay early, and `returnElapsed: true` makes the promise resolve with the elapsed time.

## [0.0.9] - 2024-07-10

The changes in this version were not recorded.

## [0.0.8] - 2024-07-10

The changes in this version were not recorded.

## [0.0.7] - 2024-06-15

### Added

- `math.formatNumber`: formats a number to a specified number of decimal places. It throws `number must be a number` when `number` is not a number, and `decimalPlaces must be an integer` when `decimalPlaces` is not an integer. Earlier editions of this changelog listed it under 0.0.6, but it first shipped in 0.0.7.

## [0.0.6] - 2024-06-15

The code of this version is the same as in 0.0.5. The changelog published with it listed `math.formatNumber` as added, but the package doesn't contain it: `formatNumber` first shipped in 0.0.7.

## [0.0.5] - 2024-06-15

The changes in this version were not recorded.

## [0.0.4] - 2024-06-15

The changes in this version were not recorded at the time. This entry was reconstructed from the published packages.

### Changed

- `randomInt` moved into the `math` namespace: import `math` from the package root and call `math.randomInt`. 0.0.2 and 0.0.3 exported `randomInt` by name from the package root.
- `math.randomInt` checks its input and throws `min and max must be numbers`, `min and max must be integers` or `min must be less than or equal to max`. 0.0.2 and 0.0.3 didn't check it.

## [0.0.3] - 2024-06-15

The changes in this version were not recorded.

## [0.0.2] - 2024-06-15

### Changed

- The package was renamed from `TSSuper` to `@thainanluiz/tssuper`.

## [0.0.1] - 2024-06-15

This version is no longer available on npm: the registry records its publish date, but not the version itself, so 0.0.2 is the oldest version that can be installed. The link above points to the last commit before it was published.

### Added

- `randomInt`: generates a random integer within a specified range. It is exported by name from the package root; the `math` namespace came in 0.0.4.

[Unreleased]: https://github.com/thainanluiz/TSSuper/compare/v0.3.4...HEAD
[0.3.4]: https://github.com/thainanluiz/TSSuper/compare/v0.3.3...v0.3.4
[0.3.3]: https://github.com/thainanluiz/TSSuper/compare/v0.3.2...v0.3.3
[0.3.2]: https://github.com/thainanluiz/TSSuper/compare/v0.3.1...v0.3.2
[0.3.1]: https://github.com/thainanluiz/TSSuper/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/thainanluiz/TSSuper/compare/v0.2.3...v0.3.0
[0.2.3]: https://github.com/thainanluiz/TSSuper/compare/v0.2.2...v0.2.3
[0.2.2]: https://github.com/thainanluiz/TSSuper/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/thainanluiz/TSSuper/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/thainanluiz/TSSuper/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/thainanluiz/TSSuper/compare/c4dd5bc8b63ec3ee19c77fb1012c36d0de2d3142...v0.1.0
[0.0.12]: https://www.npmjs.com/package/@thainanluiz/tssuper/v/0.0.12
[0.0.11]: https://www.npmjs.com/package/@thainanluiz/tssuper/v/0.0.11
[0.0.10]: https://www.npmjs.com/package/@thainanluiz/tssuper/v/0.0.10
[0.0.9]: https://www.npmjs.com/package/@thainanluiz/tssuper/v/0.0.9
[0.0.8]: https://www.npmjs.com/package/@thainanluiz/tssuper/v/0.0.8
[0.0.7]: https://www.npmjs.com/package/@thainanluiz/tssuper/v/0.0.7
[0.0.6]: https://www.npmjs.com/package/@thainanluiz/tssuper/v/0.0.6
[0.0.5]: https://www.npmjs.com/package/@thainanluiz/tssuper/v/0.0.5
[0.0.4]: https://www.npmjs.com/package/@thainanluiz/tssuper/v/0.0.4
[0.0.3]: https://www.npmjs.com/package/@thainanluiz/tssuper/v/0.0.3
[0.0.2]: https://www.npmjs.com/package/@thainanluiz/tssuper/v/0.0.2
[0.0.1]: https://github.com/thainanluiz/TSSuper/tree/34ca41c33cbe5bbb6e32daefeb41617f82384fd7
