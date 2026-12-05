import type { AbortSignalLike } from "./abortSignalLike";

/**
 * The type of the signal that {@link retry}, {@link timeout} and
 * {@link mapLimit} give to the work they start, such as the `fn` of `retry`:
 * the global `AbortSignal` when your typings declare one (the DOM or the
 * Node.js typings), so it can be passed to `fetch` as it is, and
 * {@link AbortSignalLike} otherwise.
 *
 * @remarks
 * At run time it is always a real `AbortSignal`, from an `AbortController` that
 * the function creates each time it is called: one signal for the whole call,
 * shared by all the attempts of `retry` and all the items of `mapLimit`. Pass
 * it on to the work you start, so that the work stops too, not only the wait
 * for it.
 *
 * @example
 * ```ts
 * import { retry, type TaskSignal } from "@thainanluiz/tssuper/async";
 *
 * // With the DOM or the Node.js typings, TaskSignal is AbortSignal, so fetch accepts it
 * function load(attempt: number, signal: TaskSignal) {
 *   return fetch(`https://example.com/page/${attempt}`, { signal });
 * }
 * const response = await retry(load);
 * ```
 *
 * @since 0.2.2
 */
export type TaskSignal = typeof globalThis extends {
  /** The global `AbortSignal` class, when the typings declare one. */
  AbortSignal: {
    /** The type of its instances, which `fetch` accepts. */
    prototype: infer S;
  };
}
  ? S
  : AbortSignalLike;
