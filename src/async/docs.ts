/**
 * Asynchronous work that can fail, take too long or needs a limit:
 * {@link retry}, {@link timeout}, {@link debounce}, {@link throttle} and
 * {@link mapLimit}.
 *
 * Import the functions and types by name from `@thainanluiz/tssuper/async`,
 * added in 0.2.2, or use the `async` namespace of the package root. `async` is
 * a valid name for an import or a variable, but `async.retry(...)` is easy to
 * misread next to the `async` keyword, so these examples import by name.
 *
 * ## Stopping early
 *
 * Every function accepts an optional `signal`: see
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal | Stopping early with a signal}.
 * `retry`, `timeout` and `mapLimit` return a promise and follow the same rules
 * as `delay`. None of them returns a `cancel` function: stop them with the
 * signal.
 *
 * `debounce` and `throttle` return a function instead, with `cancel()`,
 * `flush()` and `pending()`. Aborting the signal drops the waiting call and
 * turns the function off for good.
 *
 * `retry`, `timeout` and `mapLimit` also pass a signal of their own to the
 * function you give them, typed {@link TaskSignal}. Pass it on to the work you
 * start, as in `fetch(url, { signal })`, so that the work stops too, not only
 * the wait for it. What aborts it:
 *
 * - `retry`: your `signal`, with the same reason.
 * - `timeout`: the end of the time limit, with the `TimeoutError` the promise
 *   rejects with, or your `signal`, with the same reason.
 * - `mapLimit`: the first failure, with its error, or your `signal`, with the
 *   same reason. The same signal goes to every call.
 *
 * `debounce` and `throttle` pass `callback` only the `this` and the arguments
 * of a call.
 *
 * ## The name of the function you pass
 *
 * The name says how the function is used. `retry(fn, options?)` takes it as
 * its first argument, as the functions that take their only required value
 * directly do, so its name, `fn`, shows only in the error message
 * `fn must be a function`. `timeout` runs it once, as the one piece of work
 * it waits for, so the prop is `task`. `mapLimit`, `debounce` and `throttle`,
 * like `fixedRepeater` in `delay`, call it many times, once per item or per
 * call, so the prop is `callback`.
 *
 * @module async
 */

// Entry point of the API reference (typedoc.json), not of the package. The
// module comment lives here because TypeScript copies the first comment of
// index.ts into the published type declarations, where editors would show it
// as the documentation of the first type of the `async` namespace.
export * from "./index";
