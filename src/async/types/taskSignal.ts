import type { AbortSignalLike } from "./abortSignalLike";

/**
 * The type of the signal that the functions of `async` give to the work they
 * start, such as the `fn` of {@link retry}: the global `AbortSignal` when your
 * typings declare one (the DOM or the Node.js typings), so it can be passed to
 * `fetch` as it is, and {@link AbortSignalLike} otherwise.
 *
 * @remarks
 * At run time it is always a real `AbortSignal`, from an `AbortController` that
 * the function creates for each call. Pass it on to the work you start, so that
 * the work stops too, not only the wait for it.
 *
 * @example
 * ```ts
 * import { retry, type TaskSignal } from "@thainanluiz/tssuper/async";
 *
 * // With the DOM or the Node.js typings, TaskSignal is AbortSignal
 * function load(attempt: number, signal: TaskSignal) {
 *   return fetch(`https://example.com/page/${attempt}`, { signal });
 * }
 *
 * const response = await retry(load);
 * console.log(response.ok); // true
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
