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
 * | The promise | Resolves, as if the work had ended: `fixedDelay` with the elapsed time if `returnElapsed` is `true`, `fixedRepeater` with the number of calls made | Rejects with `signal.reason` |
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
 *     console.log("checking"); // printed at 0, 1, 2 and 3 seconds
 *     await delay.sleep(1000, { signal: controller.signal });
 *   }
 * } catch (error) {
 *   console.log((error as Error).name); // AbortError
 * }
 * ```
 *
 * How the signal is handled:
 *
 * - **The reason is passed on.** When the signal aborts, the timers are
 *   cleared and the promise rejects with `signal.reason`, whatever it is: the
 *   value passed to `controller.abort(reason)`, a `DOMException` named
 *   `AbortError` after `controller.abort()` without an argument, or a
 *   `DOMException` named `TimeoutError` for `AbortSignal.timeout(ms)`.
 * - **A signal without a reason.** If `signal.reason` is `undefined`, as in
 *   some old runtimes and polyfills, the promise rejects with an `Error` named
 *   `AbortError` and the message `This operation was aborted`.
 * - **An already aborted signal.** The function doesn't throw: it returns a
 *   promise that is already rejected with the reason, without starting any
 *   timer, and `fixedRepeater` never calls the callback. `cancel()` then does
 *   nothing.
 * - **Once settled, nothing changes.** Aborting after the promise has settled
 *   or after `cancel()` does nothing, and so does `cancel()` after an abort.
 * - **No leftover listener.** The function adds one `abort` listener to the
 *   signal and removes it when the work ends, however it ends, so one
 *   long-lived signal can be passed to any number of calls.
 * - **Any abort signal.** The signal is checked by its shape, not its class:
 *   any object with a boolean `aborted` and `addEventListener` and
 *   `removeEventListener` methods is accepted, such as the `AbortSignal` of
 *   browsers, Node.js, Deno and Bun or a polyfill. See {@link AbortSignalLike}.
 * - **Handle the rejection.** In Node.js, a rejected promise that nothing
 *   handles crashes the process by default. If you start a delay or a repeater
 *   without awaiting it and its signal may abort, add a `.catch`, or stop it
 *   with `cancel()` instead.
 *
 * @module delay
 */

// Entry point of the API reference (typedoc.json), not of the package. The
// module comment lives here because TypeScript copies the first comment of
// index.ts into the published type declarations, where editors would show it
// as the documentation of the first type of the `delay` namespace.
export * from "./index";
