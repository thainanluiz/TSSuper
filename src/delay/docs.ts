/**
 * Delays and repeated calls that can be stopped early: {@link fixedDelay},
 * {@link fixedRepeater} and {@link sleep}.
 *
 * Import the functions and types by name from `@thainanluiz/tssuper/delay`,
 * added in 0.2.0, or use the `delay` namespace of the package root, added in
 * 0.0.10.
 *
 * ## Stopping early: `cancel()` and `signal`
 *
 * Every function in `delay` accepts an optional `signal`, such as the `signal`
 * of an `AbortController` (added in 0.2.0). `fixedDelay` and `fixedRepeater`
 * also return a `cancel` function. They stop the work in different ways:
 *
 * | | `cancel()` | Aborting `signal` |
 * | --- | --- | --- |
 * | The promise | Resolves, as if the work had ended: `fixedDelay` with the elapsed time if `returnElapsed` is `true`, `fixedRepeater` with the number of calls made | Rejects with `signal.reason`, or with an `Error` named `"AbortError"` if the signal has no reason |
 * | Meant for | The code that started the work and holds `{ promise, cancel }`, to end it as a normal outcome | Code that passes one signal to several operations, such as a `fetch` call and a wait, to stop all of them when the whole task is aborted |
 * | Available in | `fixedDelay`, `fixedRepeater` | `fixedDelay`, `fixedRepeater`, `sleep` |
 *
 * Rejecting is what `fetch` and other standard APIs do on abort, and it stops
 * the code that awaits the promise. A loop that waits between steps ends at the
 * first `await` after the abort, instead of running on without waiting:
 *
 * ```ts
 * import { delay } from "@thainanluiz/tssuper";
 *
 * const controller = new AbortController();
 * setTimeout(() => controller.abort(), 3500);
 *
 * try {
 *   for (;;) {
 *     // Printed at 0, 1, 2 and 3 seconds
 *     console.log("checking"); // => checking
 *     await delay.sleep(1000, { signal: controller.signal });
 *   }
 * } catch (error) {
 *   console.log((error as Error).name); // => AbortError
 * }
 * ```
 *
 * The rules for the signal are the same in every function of `delay` and
 * `async` that returns a promise (`async.debounce` and `async.throttle`, which
 * return a function, have rules of their own): see
 * {@link https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#stopping-early-with-a-signal | Stopping early with a signal}.
 * Its type is {@link AbortSignalLike}. With `cancel()`, whichever comes first
 * settles the promise, and the other then does nothing: `cancel()` after an
 * abort, an abort after `cancel()`, and `cancel()` when the signal was already
 * aborted. To stop a delay or a repeater without a rejection to handle, use
 * `cancel()` instead of the signal.
 *
 * @module delay
 */

// Entry point of the API reference (typedoc.json), not of the package. The
// module comment lives here because TypeScript copies the first comment of
// index.ts into the published type declarations, where editors would show it
// as the documentation of the first type of the `delay` namespace.
export * from "./index";
