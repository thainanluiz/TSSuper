# Examples

Each file shows one function and ends with an `Example output` comment, which CI checks against what the example prints (see [Checking the output](#checking-the-output)). A `~` in the output marks a value that varies slightly between runs, such as an elapsed time.

| Example | Function |
| --- | --- |
| [`math/randomInt.ts`](math/randomInt.ts) | `math.randomInt` |
| [`math/randomFloat.ts`](math/randomFloat.ts) | `math.randomFloat`, including the error when only `min` is given and it is above 1 |
| [`math/secureRandomInt.ts`](math/secureRandomInt.ts) | `math.secureRandomInt`: a verification code and a raffle winner |
| [`math/round.ts`](math/round.ts) | `math.round`, compared with `Math.round` and `toFixed` |
| [`math/clamp.ts`](math/clamp.ts) | `math.clamp`, including a bound that is omitted |
| [`math/sum.ts`](math/sum.ts) | `math.sum`, compared with adding the numbers one by one |
| [`math/mean.ts`](math/mean.ts) | `math.mean`, compared with dividing the sum by the length, and the error for an empty array |
| [`math/median.ts`](math/median.ts) | `math.median` next to `math.mean` with an outlier, and `sort()` without a comparator |
| [`math/formatNumber.ts`](math/formatNumber.ts) | `math.formatNumber`, which is deprecated, next to the same call with `math.round` |
| [`delay/fixedDelay.ts`](delay/fixedDelay.ts) | `delay.fixedDelay` |
| [`delay/fixedRepeater.ts`](delay/fixedRepeater.ts) | `delay.fixedRepeater` |
| [`delay/fixedRepeaterAsync.ts`](delay/fixedRepeaterAsync.ts) | `delay.fixedRepeater` with an async callback: polling that stops once the work is done |
| [`delay/sleep.ts`](delay/sleep.ts) | `delay.sleep`, stopped early with an `AbortController` |
| [`async/retry.ts`](async/retry.ts) | `async.retry`: a call that fails twice, the error of the last call and `shouldRetry` |
| [`async/timeout.ts`](async/timeout.ts) | `async.timeout`: a task in time, one that takes too long and whose signal aborts, and a promise that goes on |
| [`async/mapLimit.ts`](async/mapLimit.ts) | `async.mapLimit`: four downloads, two at a time, the order of the results and the first failure |

## Running an example

The examples import the package by its name, `@thainanluiz/tssuper`, or by the subpath of a module, such as `@thainanluiz/tssuper/async`, just like your code would. Inside this repository, Node.js resolves that name to the local build in `dist/` (a package can import itself by name through its `exports` field), so build the package first.

From the repository root, install and build once:

```sh
npm ci
npm run build
```

Then pass an example to Node.js on standard input, as a TypeScript ES module.

In Bash, zsh or the Windows Command Prompt:

```sh
node --input-type=module-typescript < examples/math/round.ts
```

In PowerShell:

```powershell
Get-Content examples/math/round.ts -Raw | node --input-type=module-typescript
```

Node.js strips the type annotations itself, so no extra tool is required. This needs Node.js 22.18 or later.

Notes:

- Run the command from the repository root. Node.js resolves the package name from the current directory.
- `node examples/math/round.ts` does not work here. The repository's `package.json` sets `"type": "commonjs"`, so Node.js would load the file as CommonJS and reject its `import` statement.
- Run `npm run build` again after changing anything in `src/`, because the examples use the built package, not the source files.

## Type checking

`npm run typecheck` also type-checks the examples. For that check, `tsconfig.json` maps `@thainanluiz/tssuper` and the subpath of each module to `src/`, so the examples are checked against the current source without a build.

## Checking the output

```sh
npm run test:examples
```

This builds the package, runs every `.ts` file in `examples/` (subfolders included) and checks that it prints what its `Example output` comment says. CI runs it on Node.js 22, 24 and 26, and it needs Node.js 22.18 or later.

Each example runs as described in [Running an example](#running-an-example), against the build in `dist/`, with four changes that make its output the same on every run:

- **A virtual clock.** `setTimeout`, `setInterval`, `clearTimeout`, `clearInterval`, `Date` and `performance.now` use a virtual clock. When the example has nothing left to do but wait, the clock jumps straight to the next timer, so every duration is exact and an example that waits 2 seconds finishes in a few milliseconds.
- **A fixed `Math.random`.** Each example runs twice: once with `Math.random()` always returning 0, and once with it always returning `1 - 2 ** -32` (about 0.99999999977). With these two values, `math.randomInt` returns `min` and `max` for any range of up to 2^32 integers, and `math.randomFloat` returns `min` and, in ordinary ranges, a number just below `max`.
- **A `crypto.getRandomValues()` that returns zeros.** In both runs it fills the array it gets with zeros, so `math.secureRandomInt` always returns `min`. A value that never changes can't be checked by range, so an example of `secureRandomInt` prints only facts that hold for any result, such as the number of digits of a code.
- **One output stream.** `console.error` and `console.warn` print with the rest of the output, in order, so they count as output too.

How the `Example output` comment is compared:

- **What counts as output.** The documented output is every comment line after `// Example output:`, up to the first line that starts with `(` or the end of the comment block. Put notes in parentheses after the output: they and everything after them are not checked. Trailing spaces are ignored.
- **Times are exact.** A `~` right before a number is ignored, in the comment and in what the example prints. Under the virtual clock times don't vary, so `~1000` must be exactly 1000.
- **Random numbers are checked by range.** A number that differs between the two runs depends on `Math.random`. The documented value passes if it lies between the values printed in the two runs, and it must be an integer if both of them are. In `math/randomInt.ts`, `Random number: 5` passes for `{ min: 1, max: 10 }`, while `11`, `0` or `5.5` fail. In `math/randomFloat.ts`, `Temperature: 21.8` passes for `{ min: 18, max: 26 }`, while `26` fails.
- **Only numbers may be random.** The rest of the line must match exactly, and neither the number of lines nor the text around the numbers may depend on `Math.random`. A random word, such as "heads" or "tails", fails the check.

An example also fails if it has no `// Example output:` comment, throws, exits with an error, leaves a rejected promise unhandled, or doesn't finish within 30 seconds.

When an example fails, the check shows each line that doesn't match and why, then what the example printed, already formatted as `//` comment lines, so you can compare it with the comment or paste it in.

The virtual clock only replaces the global timers. `node:timers/promises` and `AbortSignal.timeout` still use real time, and only `Math.random` and `crypto.getRandomValues()` are fixed, not other sources of randomness such as `crypto.randomUUID()`, so don't make an example's output depend on them.
