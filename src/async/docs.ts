/**
 * Asynchronous work that can fail, take too long or needs a limit:
 * {@link retry}, {@link timeout} and {@link mapLimit}.
 *
 * Import the functions and types by name from `@thainanluiz/tssuper/async`,
 * added in 0.2.2, or use the `async` namespace of the package root. `async` is
 * a valid name for an import or a variable, but `async.retry(...)` is easy to
 * misread next to the `async` keyword, so these examples import by name.
 *
 * ## Stopping early
 *
 * Every function accepts an optional `signal`, with the same rules as in
 * `delay`: see
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal | Stopping early with a signal}.
 * None of them returns a `cancel` function: stop them with the signal.
 *
 * Each function also passes a signal of its own to the function you give it,
 * typed {@link TaskSignal}. Pass it on to the work you start, as in
 * `fetch(url, { signal })`, so that the work stops too, not only the wait for
 * it. What aborts it:
 *
 * - `retry`: your `signal`, with the same reason.
 * - `timeout`: the end of the time limit, with the `TimeoutError` the promise
 *   rejects with, or your `signal`, with the same reason.
 * - `mapLimit`: the first failure, with its error, or your `signal`, with the
 *   same reason. The same signal goes to every call.
 *
 * @module async
 */

// Entry point of the API reference (typedoc.json), not of the package. The
// module comment lives here because TypeScript copies the first comment of
// index.ts into the published type declarations, where editors would show it
// as the documentation of the first type of the `async` namespace.
export * from "./index";
