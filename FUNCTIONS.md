# API reference

TSSuper has two modules, `math` and `delay`. This page documents every function and exported type in them, and says in which version each one was added or last changed. For the changes from 0.0.12, see the [migration guide](docs/migration/0.1.0.md).

## Contents

- [Importing](#importing)
- [Conventions](#conventions)
- [`math`](#math)
  - [`math.randomInt`](#mathrandomint)
  - [`math.formatNumber`](#mathformatnumber)
  - [Types: `math.RandomIntProps`, `math.FormatNumberProps`](#math-types)
- [`delay`](#delay)
  - [`delay.fixedDelay`](#delayfixeddelay)
  - [`delay.fixedRepeater`](#delayfixedrepeater)
  - [Types: `delay.FixedDelayProps`, `delay.FixedRepeaterProps`](#delay-types)

## Importing

Each module can be imported in two ways, with ES modules, CommonJS and TypeScript.

From its subpath, which exports the module's functions and types by name (added in 0.2.0):

```ts
// ES modules and TypeScript
import { randomInt, formatNumber, type RandomIntProps } from "@thainanluiz/tssuper/math";
import { fixedDelay, fixedRepeater, type FixedDelayProps } from "@thainanluiz/tssuper/delay";

// CommonJS
const { randomInt, formatNumber } = require("@thainanluiz/tssuper/math");
const { fixedDelay, fixedRepeater } = require("@thainanluiz/tssuper/delay");
```

From the package root, which exports each module as a namespace:

```ts
// ES modules and TypeScript
import { math, delay } from "@thainanluiz/tssuper";

// CommonJS
const { math, delay } = require("@thainanluiz/tssuper");
```

Both ways give the same functions and types: `math.randomInt` from the root is the same function as `randomInt` from `@thainanluiz/tssuper/math`, and `math.RandomIntProps` is the same type as `RandomIntProps`. Importing from both in one project doesn't duplicate any code. This page names each function by its namespace, as in `math.randomInt`.

**Which one to use.** In code that a bundler packs for the browser, prefer the subpaths: with any bundler, the bundle keeps only the functions you import. Measured with esbuild and Rollup, one function takes 0.7 to 1.1 KB minified (0.4 to 0.6 KB gzipped). From the root, Rollup also keeps only the functions you use, but esbuild keeps every function of each module you use (1.8 to 1.9 KB minified for one module). Where bundle size doesn't matter, such as in Node.js, the two are equivalent: choose the style you prefer.

Notes:

- TypeScript finds the types of the subpaths with every `moduleResolution` setting, including the legacy `node` (`node10`).
- The subpaths need a tool that reads the `exports` field of `package.json`, as Node.js, Deno, Bun and current bundlers do. With a tool that ignores it, such as webpack 4, import from the root.
- With ES modules, `math` and `delay` are module namespace objects, like the result of `import * as math from "..."`: they have no prototype and can't be extended. Use `Object.hasOwn(math, "randomInt")` or `"randomInt" in math` instead of `math.hasOwnProperty("randomInt")`. With CommonJS, they are plain objects.

## Conventions

These rules apply to every function:

- **Arguments.** A function takes a single object argument, its props. The exception, from 0.2.0 on, is a new function whose only required input is a single value: it takes that value as its first argument, followed by an optional options object. Functions added earlier, such as `delay.fixedDelay`, keep their props object. Any object is accepted as props or options, including class instances (properties can be getters) and objects without a prototype; `null`, primitives, arrays and functions are not. Unknown properties are ignored.
- **Validation on the call.** The input is checked when the function is called, before any timer starts, in the order listed in each function's error table. The first failure is thrown. `fixedDelay` and `fixedRepeater` throw on the call; their promise never rejects because of invalid input.
- **Two error classes.** A `TypeError` means a value has the wrong type, such as a string instead of a number, `null`, or a missing required property. A `RangeError` means the type is right but the value is not allowed, such as a number out of range, `NaN`, or a fraction where an integer is required. A message that describes both requirements, such as `ms must be a positive number (at most 2147483647)`, is used with both classes. Both classes extend `Error`.
- **Exact messages.** The class and the text of every error message are part of the public API (see the [versioning policy](docs/versioning.md)).
- **Optional means omitted or `undefined`.** An optional property that is absent or set to `undefined` takes its default. `null` is a value of the wrong type.

## `math`

Import it from the root as `math`, or import its functions and types by name from `@thainanluiz/tssuper/math` (see [Importing](#importing)).

### `math.randomInt`

```ts
function randomInt(props?: RandomIntProps): number
```

Returns a random integer between `min` and `max`, both inclusive.

Added in 0.0.1. Changed in 0.1.0: default range, safe-integer limits, uniform results for wide ranges, error classes and messages.

#### Parameters

`props` is optional: `randomInt()` is the same as `randomInt({})`.

| Property | Type | Required | Default | Allowed values |
| --- | --- | --- | --- | --- |
| `min` | `number` | No | `0` | A safe integer, from `-9007199254740991` to `9007199254740991` |
| `max` | `number` | No | `10` | A safe integer, not less than `min`, with `max - min` at most `9007199254740991` |

#### Returns

A random integer from `min` to `max`.

#### Errors

| Message | Class | When |
| --- | --- | --- |
| `props must be an object if defined` | `TypeError` | `props` is given but is `null`, a primitive, an array or a function |
| `min must be a safe integer (between -9007199254740991 and 9007199254740991)` | `TypeError` | `min` is not a number, for example `"1"` or `null` |
| `min must be a safe integer (between -9007199254740991 and 9007199254740991)` | `RangeError` | `min` is a number but not a safe integer: `NaN`, `Infinity`, `2.5`, `2 ** 53` |
| `max must be a safe integer (between -9007199254740991 and 9007199254740991)` | `TypeError` | `max` is not a number |
| `max must be a safe integer (between -9007199254740991 and 9007199254740991)` | `RangeError` | `max` is a number but not a safe integer |
| `min must be less than or equal to max` | `RangeError` | `min` is greater than `max`, both given |
| `min must be less than or equal to max (max defaults to 10)` | `RangeError` | `max` is omitted and `min` is greater than `10` |
| `min must be less than or equal to max (min defaults to 0)` | `RangeError` | `min` is omitted and `max` is negative |
| `max - min must be at most 9007199254740991` | `RangeError` | The range is too wide, both bounds given, for example `{ min: -1, max: Number.MAX_SAFE_INTEGER }` |
| `max - min must be at most 9007199254740991 (max defaults to 10)` | `RangeError` | `max` is omitted and `min` is below `-9007199254740981` |

#### Details

- **Not for security.** The result comes from `Math.random()`, so it is not suitable for passwords, tokens, keys or other security-sensitive values. Use `crypto.getRandomValues()` for those.
- **Distribution.** A range of up to 2^32 (4294967296) values uses one `Math.random()` call per result, with a bias below one in a million. A wider range uses at least two calls and rejection sampling, so every integer in it is equally likely. If `Math.random` is replaced by a function that always returns the same value, a wide range still returns an integer in range after at most 64 draws (128 calls).
- `min` equal to `max` returns that value. It still calls `Math.random()` once, so a mocked sequence stays aligned.
- `-0` is accepted as a bound, and the result is never `-0`.

#### Example

```ts
import { math } from "@thainanluiz/tssuper";

math.randomInt(); // an integer from 0 to 10
math.randomInt({ min: 1, max: 6 }); // a die roll, from 1 to 6
math.randomInt({ min: -5 }); // from -5 to 10, because max defaults to 10

try {
  math.randomInt({ min: 15 });
} catch (error) {
  console.log(error instanceof RangeError); // true
  console.log((error as Error).message); // min must be less than or equal to max (max defaults to 10)
}
```

Full example: [`examples/math/randomInt.ts`](examples/math/randomInt.ts).

### `math.formatNumber`

```ts
function formatNumber(props: FormatNumberProps): number
```

Rounds a number to a given number of decimal places. Halves are rounded away from zero.

Added in 0.0.6. Changed in 0.1.0: rounding based on the decimal value, `decimalPlaces` limit of 100, no `-0`, error classes.

#### Parameters

| Property | Type | Required | Default | Allowed values |
| --- | --- | --- | --- | --- |
| `number` | `number` | Yes | — | A finite number |
| `decimalPlaces` | `number` | Yes | — | An integer from `0` to `100` (`-0` counts as `0`) |

#### Returns

The rounded number. It is a `number`, not a string, so trailing zeros are not kept: `{ number: 1.2, decimalPlaces: 2 }` returns `1.2`. To display a fixed number of digits, call `toFixed` on the result.

#### Errors

| Message | Class | When |
| --- | --- | --- |
| `props must be an object` | `TypeError` | `props` is missing, `null`, a primitive, an array or a function |
| `number must be a number` | `TypeError` | `number` is not a number, for example `"1.5"`, `null` or missing |
| `number must be a finite number` | `RangeError` | `number` is `NaN`, `Infinity` or `-Infinity` |
| `decimalPlaces must be an integer` | `TypeError` | `decimalPlaces` is not a number, for example `"2"`, `null` or missing |
| `decimalPlaces must be an integer` | `RangeError` | `decimalPlaces` is `NaN`, `Infinity`, `-Infinity` or a fraction such as `2.5` |
| `decimalPlaces must be non-negative` | `RangeError` | `decimalPlaces` is negative |
| `decimalPlaces must be at most 100` | `RangeError` | `decimalPlaces` is greater than `100` |

#### Details

- **Rounding uses the decimal value.** The number is rounded as JavaScript prints it (`String(number)`), not by its binary value, so `1.005` with 2 decimal places gives `1.01`, where `(1.005).toFixed(2)` gives `"1.00"`. Other examples: `-1.005` gives `-1.01`, `2.5` with 0 decimal places gives `3`, `-2.5` gives `-3`, and `0.1 + 0.2` with 2 decimal places gives `0.3`.
- Integers are returned unchanged. This includes every number of `2 ** 53` or more in absolute value, such as `1e21`.
- Numbers in exponential notation work: `1.5e-7` with 7 decimal places gives `2e-7`, and `1e-7` with 2 decimal places gives `0`.
- The result is never `-0`: `-0.001` with 2 decimal places gives `0`.

#### Example

```ts
import { math } from "@thainanluiz/tssuper";

console.log(math.formatNumber({ number: 3.14159, decimalPlaces: 2 })); // 3.14
console.log(math.formatNumber({ number: 1.005, decimalPlaces: 2 })); // 1.01
console.log(math.formatNumber({ number: -2.5, decimalPlaces: 0 })); // -3
console.log(math.formatNumber({ number: 1.2, decimalPlaces: 2 }).toFixed(2)); // 1.20
```

Full example: [`examples/math/formatNumber.ts`](examples/math/formatNumber.ts).

<a id="math-types"></a>

### Types: `math.RandomIntProps`, `math.FormatNumberProps`

```ts
type RandomIntProps = {
  min?: number; // default 0
  max?: number; // default 10
};

type FormatNumberProps = {
  number: number;
  decimalPlaces: number;
};
```

Both are exported as types of the `math` namespace, and by name from `@thainanluiz/tssuper/math`, for example to build the props elsewhere:

```ts
import { randomInt, type RandomIntProps } from "@thainanluiz/tssuper/math";

const dice: RandomIntProps = { min: 1, max: 6 };
console.log(randomInt(dice)); // an integer from 1 to 6
```

## `delay`

Import it from the root as `delay`, or import its functions and types by name from `@thainanluiz/tssuper/delay` (see [Importing](#importing)).

### `delay.fixedDelay`

```ts
function fixedDelay(props: FixedDelayProps & { returnElapsed?: false }): { promise: Promise<void>; cancel: () => void };
function fixedDelay(props: FixedDelayProps & { returnElapsed: true }): { promise: Promise<number>; cancel: () => void };
function fixedDelay(props: FixedDelayProps): { promise: Promise<number | void>; cancel: () => void };
```

Waits `ms` milliseconds, or `breakAt` milliseconds if that is shorter, or until `cancel` is called.

Added in 0.0.10. Changed in 0.1.0: delay limits, error classes, promise type from `returnElapsed`, no leftover `breakAt` timer.

#### Parameters

| Property | Type | Required | Default | Allowed values |
| --- | --- | --- | --- | --- |
| `ms` | `number` | Yes | — | A positive number, at most `2147483647` |
| `breakAt` | `number` | No | — | A positive number, at most `2147483647`. A value of `ms` or more has no effect |
| `returnElapsed` | `boolean` | No | `false` | `true` or `false` |

#### Returns

An object `{ promise, cancel }`:

- `promise` resolves when the delay ends: after `ms`, after `breakAt` if that is shorter, or when `cancel` is called. It resolves with the elapsed time in milliseconds if `returnElapsed` is `true`, and with `undefined` otherwise. It never rejects.
- `cancel()` ends the delay, clears the pending timers and resolves the promise right away. Calling it after the delay has ended does nothing.

The type of `promise` follows `returnElapsed`:

| `returnElapsed` | Type of `promise` |
| --- | --- |
| `true` | `Promise<number>` |
| `false`, `undefined` or omitted | `Promise<void>` |
| A `boolean` known only at run time, or props typed as `FixedDelayProps` | `Promise<number \| void>` |

#### Errors

| Message | Class | When |
| --- | --- | --- |
| `props must be an object` | `TypeError` | `props` is missing, `null`, a primitive, an array or a function |
| `ms must be a positive number (at most 2147483647)` | `TypeError` | `ms` is not a number, for example `"1000"`, `null` or missing |
| `ms must be a positive number (at most 2147483647)` | `RangeError` | `ms` is `0`, negative, `NaN`, `Infinity` or above `2147483647` |
| `breakAt must be a positive number if defined (at most 2147483647)` | `TypeError` | `breakAt` is defined but not a number, for example `null` or `"500"` |
| `breakAt must be a positive number if defined (at most 2147483647)` | `RangeError` | `breakAt` is `0`, negative, `NaN`, `Infinity` or above `2147483647` |
| `returnElapsed must be a boolean if defined` | `TypeError` | `returnElapsed` is defined but not a boolean, for example `null`, `"true"` or `1` |

#### Details

- The elapsed time is measured with `Date.now()`. It is usually a few milliseconds more than the delay, because timers fire late rather than early, and a change to the system clock during the delay changes it.
- `ms` and `breakAt` can be fractions, such as `0.5`. The runtime truncates them to whole milliseconds, and Node.js waits at least 1 ms.
- The limit of `2147483647` ms (about 24.8 days) is the largest delay that `setTimeout` accepts. Larger values would overflow and fire almost at once.

#### Environment notes

- The pending timer keeps a Node.js process running until the delay ends or `cancel` is called.
- Browsers may slow down timers in background tabs, which makes the delay longer.

#### Example

```ts
import { delay } from "@thainanluiz/tssuper";

// Wait half a second
await delay.fixedDelay({ ms: 500 }).promise;

// Wait up to 5 seconds, but stop after 1 second, and get the elapsed time
const { promise, cancel } = delay.fixedDelay({ ms: 5000, breakAt: 1000, returnElapsed: true });
console.log(await promise); // ~1000

cancel(); // does nothing: the delay has already ended
```

Full example: [`examples/delay/fixedDelay.ts`](examples/delay/fixedDelay.ts).

### `delay.fixedRepeater`

```ts
function fixedRepeater(props: FixedRepeaterProps): { promise: Promise<number>; cancel: () => void }
```

Calls a function a fixed number of times at a fixed interval, without overlapping calls.

Added in 0.0.12. Changed in 0.1.0: async callbacks are awaited, calls never overlap, errors reject the promise, limits and error classes.

#### Parameters

| Property | Type | Required | Default | Allowed values |
| --- | --- | --- | --- | --- |
| `callback` | `() => unknown` | Yes | — | A function. It can be async |
| `ms` | `number` | Yes | — | A positive number, at most `2147483647` |
| `times` | `number` | Yes | — | A positive integer, at most `9007199254740991` |

#### Timing

- The first call happens `ms` after `fixedRepeater` is called, and each following call starts `ms` after the previous one started.
- A call that takes longer than `ms` delays the next one, which then starts as soon as it finishes.
- If the callback returns a promise or another thenable (an object with a `then` method), the call finishes when that promise settles. Calls never overlap.

With `ms: 500`, a callback that takes 300 ms runs at about 500, 1000 and 1500 ms. One whose promise takes 700 ms runs at about 500, 1200 and 1900 ms.

#### Returns

An object `{ promise, cancel }`:

- `promise` resolves with the number of calls made once the last call has finished, including its promise. If the callback throws or its promise rejects, the repetitions stop and the promise rejects with that error.
- `cancel()` stops the repetitions and resolves the promise right away with the number of calls made so far, counting a call still in progress. Nothing that call does afterwards changes the result: a promise it returned is not awaited and is ignored even if it rejects, and an error it throws after calling `cancel` is ignored. Calling `cancel` after the promise has settled does nothing.

#### Errors

| Message | Class | When |
| --- | --- | --- |
| `props must be an object` | `TypeError` | `props` is missing, `null`, a primitive, an array or a function (for example a callback passed in place of the props) |
| `callback must be a function` | `TypeError` | `callback` is not a function, for example `undefined` or a promise |
| `ms must be a positive number (at most 2147483647)` | `TypeError` | `ms` is not a number |
| `ms must be a positive number (at most 2147483647)` | `RangeError` | `ms` is `0`, negative, `NaN`, `Infinity` or above `2147483647` |
| `times must be a positive integer (at most 9007199254740991)` | `TypeError` | `times` is not a number, for example `"3"`, `null` or missing |
| `times must be a positive integer (at most 9007199254740991)` | `RangeError` | `times` is `0`, negative, a fraction, `NaN`, `Infinity` or above `9007199254740991` |

#### Details

- A callback that returns something other than a thenable, such as `42`, `null` or `{ then: "not a function" }`, is treated as synchronous.
- If reading `then` from the returned value throws, the repetitions stop and the promise rejects with that error.
- A thenable is followed only once, even if it calls its callbacks more than once.
- If a callback promise never settles, the repeater waits forever. Call `cancel` to stop it.
- `cancel()` before the first call resolves the promise with `0`.
- The time between calls is measured with `Date.now()`. If the system clock jumps during a call, the next wait can be shorter, down to 0, but never longer than `ms`.

#### Environment notes

- Between calls, the pending timer keeps a Node.js process running. While a callback promise is pending, the repeater has no timer of its own, so whatever the callback is waiting for is what keeps the process running.
- Browsers may slow down timers in background tabs.

#### Example

```ts
import { delay } from "@thainanluiz/tssuper";

// Synchronous callback: 3 calls, one every 200 ms
const count = await delay.fixedRepeater({
  callback: () => console.log("tick"),
  ms: 200,
  times: 3,
}).promise;
console.log(count); // 3

// Async callback: poll until the work is done, at most 10 times
let attempts = 0;
const { promise, cancel } = delay.fixedRepeater({
  callback: async () => {
    attempts++;
    const done = attempts === 2; // stands for an async check, such as a fetch() call
    if (done) cancel();
  },
  ms: 500,
  times: 10,
});
console.log(await promise); // 2
```

Full examples: [`examples/delay/fixedRepeater.ts`](examples/delay/fixedRepeater.ts) and, with an async callback, [`examples/delay/fixedRepeaterAsync.ts`](examples/delay/fixedRepeaterAsync.ts).

<a id="delay-types"></a>

### Types: `delay.FixedDelayProps`, `delay.FixedRepeaterProps`

```ts
type FixedDelayProps = {
  ms: number;
  breakAt?: number;
  returnElapsed?: boolean;
};

type FixedRepeaterProps = {
  callback: () => unknown;
  ms: number;
  times: number;
};
```

Both are exported as types of the `delay` namespace, and by name from `@thainanluiz/tssuper/delay`. A value typed as `FixedDelayProps` makes `fixedDelay` return `Promise<number | void>`, because its `returnElapsed` is only known at run time:

```ts
import { delay } from "@thainanluiz/tssuper";

const options: delay.FixedDelayProps = { ms: 100, returnElapsed: true };
const elapsed = await delay.fixedDelay(options).promise; // number | void
console.log(typeof elapsed); // number
```
