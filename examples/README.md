# Examples

Each example shows one function doing one real task, in a few lines. The recipes show patterns that combine functions. CI runs every file and checks what it prints (see [Checking the output](#checking-the-output)).

For every parameter, default, limit, error message and edge case, see the [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md) and the reference of each module that it links to.

## How the examples are written

An example answers "what is this for, and how do I call it?":

1. **At most 25 lines**, comments and output included (35 for a recipe).
2. **One idea per file:** the main use of the function, with one call or a few calls of the same kind.
3. **A real task, named in the first comment**, such as "Fetch the titles of several pages, at most 2 requests at a time".
4. **Import by name from the subpath of the module**, as in `import { retry } from "@thainanluiz/tssuper/async"`.
5. **`await` at the top level**, without an `async function main()`.
6. **Nothing created only to print it:** no counters, timestamps or flags that real code wouldn't have. Print what real code would print, usually the value returned.
7. **No printed times.** A duration appears in the call, such as `delay: 500`, and in comments.
8. **A named stand-in for input and output**, of a few lines, with a comment that says what it stands for: "A stand-in for a request. In real code, this would call fetch(url)". Examples never call `fetch`.
9. **An error only when handling it is the normal use**, such as the `TimeoutError` of `async.timeout`.
10. **Short output**, written as `// =>` on the line that prints it.

What an example doesn't show, and where to find it:

| Not in an example | Where it is |
| --- | --- |
| Edge cases, such as `-0`, `NaN`, an empty array or `min` equal to `max` | The `@remarks` of the function, in the reference, and the tests |
| Error messages and the order of validation | The `@throws` of the function, in the reference, and the tests |
| Every option at once | The tables of props and options in the reference |
| When to use one function or another | The "Choosing…" sections of the [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md) |
| A pattern that combines functions | A [recipe](#recipes) |

## Examples

| Example | Task |
| --- | --- |
| [`math/randomInt.ts`](math/randomInt.ts) | Roll a die |
| [`math/randomFloat.ts`](math/randomFloat.ts) | Make up a temperature reading for test data |
| [`math/secureRandomInt.ts`](math/secureRandomInt.ts) | Send a 6-digit verification code |
| [`math/round.ts`](math/round.ts) | Round a total after tax to cents |
| [`math/clamp.ts`](math/clamp.ts) | Keep a volume level between 0 and 100 |
| [`math/sum.ts`](math/sum.ts) | Add up the weights of three parcels |
| [`math/mean.ts`](math/mean.ts) | Show the average rating of a product |
| [`math/median.ts`](math/median.ts) | Report the typical response time of a server |
| [`math/formatNumber.ts`](math/formatNumber.ts) | The deprecated `formatNumber` next to `round`, which replaces it |
| [`delay/sleep.ts`](delay/sleep.ts) | Pause between two steps of a command-line tool |
| [`delay/fixedDelay.ts`](delay/fixedDelay.ts) | Show an "Undo" button for 5 seconds, unless it is clicked |
| [`delay/fixedRepeater.ts`](delay/fixedRepeater.ts) | Count down from 3, one number per second |
| [`delay/fixedRepeaterAsync.ts`](delay/fixedRepeaterAsync.ts) | Check every second whether a job is done |
| [`async/retry.ts`](async/retry.ts) | Load settings from a service that sometimes fails |
| [`async/timeout.ts`](async/timeout.ts) | Give a slow service 1 second to answer |
| [`async/mapLimit.ts`](async/mapLimit.ts) | Fetch the titles of several pages, at most 2 requests at a time |

## Recipes

| Recipe | Task |
| --- | --- |
| [`recipes/requestWithRetryAndTimeout.ts`](recipes/requestWithRetryAndTimeout.ts) | Load a page from a service that sometimes hangs: `retry` and `timeout` together, with one signal to stop them all |
| [`recipes/backoffWithJitter.ts`](recipes/backoffWithJitter.ts) | Reconnect with exponential backoff and full jitter, with the `delay` function of `retry` |

## Running an example

The examples import the package by the subpath of a module, such as `@thainanluiz/tssuper/async`, just like your code would. Inside this repository, Node.js resolves that name to the local build in `dist/` (a package can import itself by name through its `exports` field), so build the package first.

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
- `node examples/math/round.ts` does not work here. The repository's `package.json` sets `"type": "commonjs"`, so Node.js would load the file as CommonJS and reject its `import` statement and its `await` at the top level.
- Run `npm run build` again after changing anything in `src/`, because the examples use the built package, not the source files.

## Type checking

`npm run typecheck` also type-checks the examples, with their own `examples/tsconfig.json`. It maps `@thainanluiz/tssuper` and the subpath of each module to `src/`, so the examples are checked against the current source without a build, and it treats every file as an ES module (`module: esnext`, `target: es2022`), which allows `await` at the top level.

## Checking the output

```sh
npm run test:examples
```

This builds the package, runs every `.ts` file in `examples/` (subfolders included) and checks that it prints what it documents. CI runs it on Node.js 22, 24 and 26, and it needs Node.js 22.18 or later. It also runs the checker's own fixtures, examples that must pass and examples that must fail.

The same check runs the code blocks of the documentation that have a `// =>`: each `@example` in the TSDoc comments of `src/`, and the ```` ```ts ```` blocks of the README and of [`FUNCTIONS.md`](../FUNCTIONS.md), such as the Quick start. They follow the same rules and run in the same environment as the examples, and a problem points to the file and line of the block, such as `src/math/functions/round.ts:54`. A block without `// =>`, such as one that calls `fetch`, doesn't run: `npm test` only compiles it, like every other block.

### Three ways to document the output

Each example uses exactly one of them:

- **`// =>` on the line that prints.** The comment goes on the line where the `console.log` starts, and says what that line prints: `console.log(round(2.5)); // => 3`. This is the usual way.
- **An `// Example output:` block** at the end, for a sequence printed by the same lines, such as a countdown. It also checks the order of the lines.
- **Nothing,** for an example that prints nothing. It only has to run to the end without an error.

Rules for `// =>`:

- **Every line that prints needs its `// =>`**, so nothing appears on the screen without being documented. A call written over several lines takes the comment on its first line, and a `console.log` inside a function takes it on its own line.
- **A line prints the same text every time.** A line that prints several times, as in a callback, must print the same text each time; print a total from another line, as in `console.log(await promise); // => 3`.
- **How texts are compared.** Spaces and line breaks count as one space, spaces just inside `[ ]` and `{ }` don't count, and `'` is the same as `"`. So `// => ["a", "b"]` matches what Node.js prints for that array.

### What the environment fixes

Each example runs as described in [Running an example](#running-an-example), against the build in `dist/`, with these changes:

- **A virtual clock.** `setTimeout`, `setInterval`, `clearTimeout`, `clearInterval`, `Date`, `performance.now` and `AbortSignal.timeout` use a virtual clock. When the example has nothing left to do but wait, the clock jumps straight to the next timer, so an example that waits 5 seconds finishes in a few milliseconds. `AbortSignal.timeout(ms)` aborts with a `TimeoutError` after `ms` virtual milliseconds and, like the real one, doesn't keep the process running.
- **A fixed `Math.random`.** Each example runs twice: once with `Math.random()` always returning 0, and once with it always returning `1 - 2 ** -32` (about 0.99999999977). `math.randomInt` then returns `min` and `max`, and `math.randomFloat` returns `min` and a number just below `max`.
- **A `crypto.getRandomValues()` that returns zeros.** `math.secureRandomInt` then always returns `min`.
- **No `fetch`.** Calling it fails the example, even if the example handles the error. Use a stand-in function instead.
- **One output stream.** `console.error` and `console.warn` print with the rest of the output, so they need their `// =>` too.

`node:timers/promises` still uses real time, and only `Math.random` and `crypto.getRandomValues()` are fixed, not other sources of randomness such as `crypto.randomUUID()`, so don't make an example's output depend on them.

### Random values

A number that changes between the two runs depends on `Math.random` or `crypto.getRandomValues()`:

- **With a range in parentheses,** as in `console.log(randomInt({ min: 1, max: 6 })); // => 4 (1 to 6)`, the line must print a single number. That number must lie in the range in the comment and in both runs, and the documented one must be an integer if the printed ones are. The rest of the text is compared exactly. Use a range for `math.secureRandomInt`, whose result doesn't change between the two runs: `// => Your code is 048213 (000000 to 999999)`.
- **Without a range,** the documented number must lie between the numbers printed in the two runs.
- **Only numbers may be random.** The rest of the line must match exactly, and the number of lines may not depend on the draw: a random word, such as "heads" or "tails", fails the check.

Parentheses that aren't a range, as in a message that ends with "(max defaults to 10)", are compared as text.

### In an `// Example output:` block

The documented output is every comment line after `// Example output:`, up to the first line that starts with `(` or the end of the comment block. Put notes in parentheses after the output: they are not checked. Random numbers follow the rule without a range, and a `~` right before a number is ignored.

### When an example fails

An example fails if a value doesn't match, if a line prints without being documented or is documented and never prints, if it calls `fetch`, throws, exits with an error, leaves a rejected promise unhandled, or doesn't finish within 30 seconds. The check shows each problem and what the example printed in both runs, with the line each text came from.
