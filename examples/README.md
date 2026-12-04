# Examples

Each function has a folder of examples, `examples/<module>/<function>/`, that goes from its most basic use to the most advanced ones, one idea per file. CI runs every file and checks what it prints (see [Checking the output](#checking-the-output)). The deprecated `math.formatNumber` is the only function without a folder: its example is the last one of `math.round`.

For every parameter, default, limit, error message and edge case, see the [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md) and the reference of each module that it links to.

## How the examples are written

Each file answers one question about the function, starting with "what is this for, and how do I call it?":

1. **A folder per function, files numbered from basic to advanced:** `01-basic.ts`, then `02-…`, `03-…`, one for each real use of the function, up to about five, named `NN-what-it-shows.ts` in kebab-case, as in `retry/04-retry-only-some-errors.ts`.
2. **One idea per file.** `01-basic.ts` shows the main use. Each later file adds one thing: an option, handling an error, stopping early or combining the function with another one.
3. **At most 25 lines for `01-basic.ts`, and 35 for the others**, comments and output included.
4. **A real task, named in the first comment**, such as "Fetch the titles of several pages, at most 2 requests at a time".
5. **Import by name from the subpath of the module**, as in `import { retry } from "@thainanluiz/tssuper/async"`.
6. **`await` at the top level**, without an `async function main()`.
7. **Print what real code would show:** a result, a message to the user or a log line of the work. No counters, timestamps or flags created only to prove something, and no measured times: a duration appears in the call, such as `delay: 500`, and in comments. The exception is an example where the time a call runs is what it shows, as for `debounce` and `throttle`: it prints the measured time with a `~` before it, as in `at ~500 ms`, because a real run takes a few milliseconds more.
8. **A named stand-in for input and output**, of a few lines, with a comment that says what it stands for: "A stand-in for a request. In real code, this would call fetch(url)". Examples never call `fetch`.
9. **Output written as `// =>`** on the line that prints it, or as an `// Example output:` block for a sequence of log lines.

What the examples leave to the reference:

| Not in the examples | Where it is |
| --- | --- |
| Edge cases, such as `-0`, `NaN`, an empty array or `min` equal to `max` | The `@remarks` of the function, in the reference, and the tests |
| Error messages and the order of validation | The `@throws` of the function, in the reference, and the tests |
| When to use one function or another | The "Choosing…" sections of the [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md) |

## `math`

### [`math/randomInt/`](math/randomInt/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](math/randomInt/01-basic.ts) | Roll a die |
| [`02-defaults.ts`](math/randomInt/02-defaults.ts) | The default range, from 0 to 10, and an omitted bound |
| [`03-pick-from-a-list.ts`](math/randomInt/03-pick-from-a-list.ts) | Offer a random discount from a list, through a random index |
| [`04-large-range.ts`](math/randomInt/04-large-range.ts) | Make up a 12-digit order number, from a wide range of safe integers |
| [`05-handle-an-invalid-range.ts`](math/randomInt/05-handle-an-invalid-range.ts) | Explain a range typed by the user that doesn't work: the `RangeError` |

### [`math/randomFloat/`](math/randomFloat/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](math/randomFloat/01-basic.ts) | Make up a temperature reading between 18 and 26 degrees |
| [`02-defaults.ts`](math/randomFloat/02-defaults.ts) | From 0 up to, but not including, 1, like `Math.random()` |
| [`03-random-wait.ts`](math/randomFloat/03-random-wait.ts) | Wait a random time before reconnecting, with `delay.sleep` |
| [`04-round-the-result.ts`](math/randomFloat/04-round-the-result.ts) | Make up a price with cents, with `math.round` |
| [`05-handle-an-invalid-range.ts`](math/randomFloat/05-handle-an-invalid-range.ts) | A `min` above 1 needs a `max` too, because `max` defaults to 1 |

### [`math/secureRandomInt/`](math/secureRandomInt/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](math/secureRandomInt/01-basic.ts) | Send a 6-digit verification code |
| [`02-pick-a-winner.ts`](math/secureRandomInt/02-pick-a-winner.ts) | Draw the winner of a raffle |
| [`03-pick-a-reviewer.ts`](math/secureRandomInt/03-pick-a-reviewer.ts) | Assign a random reviewer that no one can predict, through a random index |

`secureRandomInt` takes the same props as `randomInt`; its uses differ in what is at stake, not in how it is called, so it has fewer examples.

### [`math/round/`](math/round/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](math/round/01-basic.ts) | Round a total after tax to cents |
| [`02-whole-numbers.ts`](math/round/02-whole-numbers.ts) | Round a rating to whole stars: `decimalPlaces` defaults to 0 |
| [`03-halves-away-from-zero.ts`](math/round/03-halves-away-from-zero.ts) | Round temperature changes: 2.5 and -2.5 give 3 and -3 |
| [`04-show-trailing-zeros.ts`](math/round/04-show-trailing-zeros.ts) | Show a price with two decimal places: the result is a number, so use `toFixed` |
| [`05-percentages.ts`](math/round/05-percentages.ts) | Show the result of a poll with one decimal place |
| [`06-replace-format-number.ts`](math/round/06-replace-format-number.ts) | Move code from the deprecated `formatNumber` to `round` |

### [`math/clamp/`](math/clamp/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](math/clamp/01-basic.ts) | Keep a volume level between 0 and 100 |
| [`02-one-bound.ts`](math/clamp/02-one-bound.ts) | Keep a price from going below zero, with only `min` |
| [`03-keep-a-box-on-screen.ts`](math/clamp/03-keep-a-box-on-screen.ts) | Keep a tooltip inside the window |
| [`04-handle-invalid-input.ts`](math/clamp/04-handle-invalid-input.ts) | Fall back to a default when the input is `NaN`: the `RangeError` |

`clamp` has two bounds and nothing else to configure, so it has fewer examples.

### [`math/sumDecimal/`](math/sumDecimal/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](math/sumDecimal/01-basic.ts) | The prices of a cart add up to `25.1`, where `sumBinary` gives `25.099999999999998` |
| [`02-values-from-a-form.ts`](math/sumDecimal/02-values-from-a-form.ts) | Add up the amounts typed in the fields of a form |
| [`03-a-column-of-a-csv.ts`](math/sumDecimal/03-a-column-of-a-csv.ts) | Add up the amount column of a CSV file |
| [`04-what-it-cant-fix.ts`](math/sumDecimal/04-what-it-cant-fix.ts) | A value already off from a multiplication stays off: round it first |
| [`05-handle-invalid-values.ts`](math/sumDecimal/05-handle-invalid-values.ts) | Find the field of a form that isn't a number |
| [`06-from-a-map-or-set.ts`](math/sumDecimal/06-from-a-map-or-set.ts) | Add up the values of a `Map`, spread into an array |
| [`07-amounts-in-integer-cents.ts`](math/sumDecimal/07-amounts-in-integer-cents.ts) | Add up a cart with the prices in integer cents, so no rounding error appears |

### [`math/meanDecimal/`](math/meanDecimal/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](math/meanDecimal/01-basic.ts) | The average of two grades is `7.65`, where `meanBinary` gives `7.6499999999999995` |
| [`02-values-from-a-form.ts`](math/meanDecimal/02-values-from-a-form.ts) | Average the prices typed in a form |
| [`03-what-it-cant-fix.ts`](math/meanDecimal/03-what-it-cant-fix.ts) | A value already off from a multiplication stays off: round it first |
| [`04-no-values-yet.ts`](math/meanDecimal/04-no-values-yet.ts) | An empty array throws, instead of showing "Rated NaN" |
| [`05-average-of-a-field.ts`](math/meanDecimal/05-average-of-a-field.ts) | Average a field of a list of objects, mapped into an array |

### [`math/medianDecimal/`](math/medianDecimal/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](math/medianDecimal/01-basic.ts) | The typical price of a coffee is `3.15`, where `medianBinary` gives `3.1500000000000004` |
| [`02-odd-and-even-lengths.ts`](math/medianDecimal/02-odd-and-even-lengths.ts) | The middle price, or the midpoint of the two in the middle |
| [`03-median-or-mean.ts`](math/medianDecimal/03-median-or-mean.ts) | A typo in a survey moves the mean, not the median |
| [`04-the-list-stays-as-it-is.ts`](math/medianDecimal/04-the-list-stays-as-it-is.ts) | The list keeps the order the prices were typed in |
| [`05-what-it-cant-fix.ts`](math/medianDecimal/05-what-it-cant-fix.ts) | A value already off from a multiplication stays off: round it first |

The decimal functions are for values typed by people, so their examples use prices, grades, surveys, forms and CSV files.

### [`math/sumBinary/`](math/sumBinary/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](math/sumBinary/01-basic.ts) | The six probabilities of a die add up to 1, where adding one by one gives `0.9999999999999999` |
| [`02-large-and-small-numbers.ts`](math/sumBinary/02-large-and-small-numbers.ts) | Keep a small correction between two large terms that cancel out |
| [`03-total-of-computed-values.ts`](math/sumBinary/03-total-of-computed-values.ts) | The length of a path, from segments computed with `Math.hypot` |
| [`04-typed-arrays.ts`](math/sumBinary/04-typed-arrays.ts) | Add up samples from a `Float64Array`, copied into an array |
| [`05-handle-invalid-values.ts`](math/sumBinary/05-handle-invalid-values.ts) | Find the result of a computation that came out `NaN` |

### [`math/meanBinary/`](math/meanBinary/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](math/meanBinary/01-basic.ts) | Average the run times of a benchmark |
| [`02-very-large-values.ts`](math/meanBinary/02-very-large-values.ts) | Average values near the largest number, where adding first overflows |
| [`03-typed-arrays.ts`](math/meanBinary/03-typed-arrays.ts) | Average samples from a `Float64Array`, spread into an array |
| [`04-no-values-yet.ts`](math/meanBinary/04-no-values-yet.ts) | An empty array throws, instead of spreading `NaN` |

### [`math/medianBinary/`](math/medianBinary/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](math/medianBinary/01-basic.ts) | The typical run time of a benchmark |
| [`02-odd-and-even-lengths.ts`](math/medianBinary/02-odd-and-even-lengths.ts) | The middle value, or the exact midpoint of two computed fractions |
| [`03-median-or-mean.ts`](math/medianBinary/03-median-or-mean.ts) | A run slowed down by a pause moves the mean, not the median |
| [`04-the-list-stays-as-it-is.ts`](math/medianBinary/04-the-list-stays-as-it-is.ts) | The series keeps its order; `sort()` would sort the numbers as text |

The binary functions are for computed values, so their examples use scientific and statistical data. For prices and other values typed in decimal, use `sumDecimal`, `meanDecimal` and `medianDecimal` (above), and see the "Choosing between decimal and binary" section of the [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary).

The deprecated `formatNumber` has no folder: its example is [`round/06-replace-format-number.ts`](math/round/06-replace-format-number.ts). The files `math/<function>.ts` stay, because older versions link to them, and only point to these folders.

`sum`, `mean` and `median` were removed in 0.3.0. Older versions link to their folders, so [`math/sum/`](math/sum/), [`math/mean/`](math/mean/) and [`math/median/`](math/median/) stay, with only a README that points to the folders of the decimal and binary functions that replaced them.

## `delay`

### [`delay/sleep/`](delay/sleep/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](delay/sleep/01-basic.ts) | Pause between two steps of a command-line tool |
| [`02-pace-a-loop.ts`](delay/sleep/02-pace-a-loop.ts) | Send one chat message per second, to stay under a rate limit |
| [`03-stop-early.ts`](delay/sleep/03-stop-early.ts) | Cancel an automatic logout when the user clicks "Stay" (`signal`) |
| [`04-stop-a-loop.ts`](delay/sleep/04-stop-a-loop.ts) | End a polling loop when the user leaves the page: the next wait rejects |
| [`05-deadline-for-several-steps.ts`](delay/sleep/05-deadline-for-several-steps.ts) | Give several waits one deadline with `AbortSignal.timeout` |

### [`delay/fixedDelay/`](delay/fixedDelay/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](delay/fixedDelay/01-basic.ts) | Show an "Undo" button for 5 seconds; `cancel()` ends the wait early |
| [`02-cap-the-wait.ts`](delay/fixedDelay/02-cap-the-wait.ts) | Wait as long as a server asks, but at most 2 seconds (`breakAt`) |
| [`03-get-the-elapsed-time.ts`](delay/fixedDelay/03-get-the-elapsed-time.ts) | Tell how long the user took to click "Undo" (`returnElapsed`) |
| [`04-cancel-or-abort.ts`](delay/fixedDelay/04-cancel-or-abort.ts) | `cancel()` resolves the promise, while aborting the signal rejects it |

### [`delay/fixedRepeater/`](delay/fixedRepeater/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](delay/fixedRepeater/01-basic.ts) | Count down from 3, one number per second |
| [`02-stop-with-cancel.ts`](delay/fixedRepeater/02-stop-with-cancel.ts) | Ring until the user answers: `cancel()` and the number of calls made |
| [`03-check-until-done.ts`](delay/fixedRepeater/03-check-until-done.ts) | Check a job with an async callback until it is done, and stop from inside |
| [`04-slow-calls-dont-overlap.ts`](delay/fixedRepeater/04-slow-calls-dont-overlap.ts) | Back up a folder: a call that takes longer than `ms` delays the next one |
| [`05-stop-when-a-call-fails.ts`](delay/fixedRepeater/05-stop-when-a-call-fails.ts) | Stop syncing at the first failure: the promise rejects with its error |
| [`06-stop-with-a-signal.ts`](delay/fixedRepeater/06-stop-with-a-signal.ts) | Stop a slideshow when the user leaves the page (`signal`) |

The files `delay/sleep.ts`, `delay/fixedDelay.ts`, `delay/fixedRepeater.ts` and `delay/fixedRepeaterAsync.ts` stay, because older versions link to them, and only point to these folders.

## `async`

### [`async/retry/`](async/retry/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](async/retry/01-basic.ts) | Load settings from a service that sometimes fails: up to 3 attempts by default |
| [`02-wait-between-attempts.ts`](async/retry/02-wait-between-attempts.ts) | Connect to a database that takes a few seconds to start, once a second (`delay`) |
| [`03-when-every-attempt-fails.ts`](async/retry/03-when-every-attempt-fails.ts) | Give up on a service that stays down: the error of the last attempt |
| [`04-retry-only-some-errors.ts`](async/retry/04-retry-only-some-errors.ts) | Retry a server error, but not a "404 Not Found" (`shouldRetry`) |
| [`05-backoff-with-jitter.ts`](async/retry/05-backoff-with-jitter.ts) | Reconnect with exponential backoff and full jitter (`delay` as a function) |
| [`06-with-timeout-and-abort.ts`](async/retry/06-with-timeout-and-abort.ts) | Give each attempt a time limit with `timeout`, and stop everything with one signal |

### [`async/timeout/`](async/timeout/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](async/timeout/01-basic.ts) | Load a report that answers in time: its result comes through |
| [`02-when-time-runs-out.ts`](async/timeout/02-when-time-runs-out.ts) | Show a message when a service is too slow: the `TimeoutError` |
| [`03-fall-back-to-a-cached-value.ts`](async/timeout/03-fall-back-to-a-cached-value.ts) | Use a cached exchange rate when the service is slow |
| [`04-stop-the-work.ts`](async/timeout/04-stop-the-work.ts) | Stop an upload that takes too long, through the signal the task receives |
| [`05-cancel-from-outside.ts`](async/timeout/05-cancel-from-outside.ts) | Let the user cancel before the time runs out (`signal`) |
| [`06-a-promise-you-already-have.ts`](async/timeout/06-a-promise-you-already-have.ts) | Stop waiting for work started elsewhere, which goes on (`task: () => promise`) |

### [`async/debounce/`](async/debounce/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](async/debounce/01-basic.ts) | Search as the user types, once they stop typing for 300 ms |
| [`02-one-call-per-pause.ts`](async/debounce/02-one-call-per-pause.ts) | Check an email field at each pause, with the text of the last key |
| [`03-act-on-the-first-click.ts`](async/debounce/03-act-on-the-first-click.ts) | Pay once when "Pay" is clicked three times (`leading: true, trailing: false`) |
| [`04-save-at-least-every.ts`](async/debounce/04-save-at-least-every.ts) | Save a draft at least once a second while the user types without pausing (`maxWait`) |
| [`05-flush-and-cancel.ts`](async/debounce/05-flush-and-cancel.ts) | Save at once when the user leaves, drop the draft on "Discard", show "Unsaved changes" |
| [`06-handle-errors.ts`](async/debounce/06-handle-errors.ts) | Catch the error of a delayed search inside the callback |
| [`07-stop-with-a-signal.ts`](async/debounce/07-stop-with-a-signal.ts) | Turn the search off when the search box leaves the screen (`signal`) |

### [`async/throttle/`](async/throttle/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](async/throttle/01-basic.ts) | Update a "back to top" button while the user scrolls, at most every 200 ms |
| [`02-leading-and-trailing.ts`](async/throttle/02-leading-and-trailing.ts) | What `leading: false` and `trailing: false` change on the same scroll |
| [`03-a-button-clicked-many-times.ts`](async/throttle/03-a-button-clicked-many-times.ts) | Refresh at most once a second, however fast "Refresh" is clicked |
| [`04-flush-and-cancel.ts`](async/throttle/04-flush-and-cancel.ts) | Send the mouse position, at once when the mouse stops, and drop it when the mouse leaves |
| [`05-stop-with-a-signal.ts`](async/throttle/05-stop-with-a-signal.ts) | Stop showing the progress of a download the user cancels (`signal`) |

### [`async/mapLimit/`](async/mapLimit/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](async/mapLimit/01-basic.ts) | Fetch the titles of several pages, at most 2 requests at a time |
| [`02-results-in-order.ts`](async/mapLimit/02-results-in-order.ts) | Look up prices that answer in any order: the results keep the order of the list |
| [`03-at-most-n-at-once.ts`](async/mapLimit/03-at-most-n-at-once.ts) | Resize photos 2 at a time, with a log of each start and end |
| [`04-stop-at-the-first-failure.ts`](async/mapLimit/04-stop-at-the-first-failure.ts) | Stop uploading files when one upload fails |
| [`05-cancel-from-outside.ts`](async/mapLimit/05-cancel-from-outside.ts) | Let the user cancel a newsletter halfway (`signal`) |

## `is`

### [`is/isDefined/`](is/isDefined/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](is/isDefined/01-basic.ts) | Show the users found for a list of ids, dropping the ids no user has (`filter(isDefined)`) |
| [`02-null-is-a-value.ts`](is/isDefined/02-null-is-a-value.ts) | List the sale prices that have loaded, keeping the `null` of a product that isn't on sale |
| [`03-with-assert.ts`](is/isDefined/03-with-assert.ts) | Start a server only with the port from the settings (`assert`) |

### [`is/isNonNullable/`](is/isNonNullable/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](is/isNonNullable/01-basic.ts) | Send a newsletter to the contacts with an email, which is `null` in some rows and missing in others |
| [`02-optional-chaining.ts`](is/isNonNullable/02-optional-chaining.ts) | Print the cities of shipping labels from orders with no customer or no city |

### [`is/isArray/`](is/isArray/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](is/isArray/01-basic.ts) | Count the items of a shopping list read from storage, which may be broken |
| [`02-check-each-item.ts`](is/isArray/02-check-each-item.ts) | Add up saved scores, checking each item, where `Array.isArray` would let a text through |
| [`03-one-or-many.ts`](is/isArray/03-one-or-many.ts) | Send an email to one address or a `readonly` list of them |

### [`is/isPlainObject/`](is/isPlainObject/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](is/isPlainObject/01-basic.ts) | Read the event of a webhook, whose body must be a JSON object |
| [`02-data-that-json-can-hold.ts`](is/isPlainObject/02-data-that-json-can-hold.ts) | Save a draft as JSON, refusing a `Map` that would be saved as `{}` |
| [`03-merge-settings.ts`](is/isPlainObject/03-merge-settings.ts) | Merge saved settings over the defaults, going into plain objects only |

### [`is/assert/`](is/assert/)

| Example | What it shows |
| --- | --- |
| [`01-basic.ts`](is/assert/01-basic.ts) | Show the total of the order the user clicked on, which must exist |
| [`02-check-parsed-data.ts`](is/assert/02-check-parsed-data.ts) | Check a settings file field by field, without nested `if`s |
| [`03-lazy-message.ts`](is/assert/03-lazy-message.ts) | Import rows with a message built only when a row fails (`message` as a function) |
| [`04-handle-the-error.ts`](is/assert/04-handle-the-error.ts) | Tell an outdated save file from other errors, by the `AssertionError` name |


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
node --input-type=module-typescript < examples/async/retry/01-basic.ts
```

In PowerShell:

```powershell
Get-Content examples/async/retry/01-basic.ts -Raw | node --input-type=module-typescript
```

Node.js strips the type annotations itself, so no extra tool is required. This needs Node.js 22.18 or later.

Notes:

- Run the command from the repository root. Node.js resolves the package name from the current directory.
- `node examples/async/retry/01-basic.ts` does not work here. The repository's `package.json` sets `"type": "commonjs"`, so Node.js would load the file as CommonJS and reject its `import` statement and its `await` at the top level.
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

The documented output is every comment line after `// Example output:`, up to the first line that starts with `(` or the end of the comment block. Put notes in parentheses after the output: they are not checked. Random numbers follow the rule without a range.

A `~` right before a number is ignored, in a `// =>` comment and in an `// Example output:` block: it marks a measured time, which the virtual clock makes exact.

### When an example fails

An example fails if a value doesn't match, if a line prints without being documented or is documented and never prints, if it calls `fetch`, throws, exits with an error, leaves a rejected promise unhandled, or doesn't finish within 30 seconds. The check shows each problem and what the example printed in both runs, with the line each text came from.
