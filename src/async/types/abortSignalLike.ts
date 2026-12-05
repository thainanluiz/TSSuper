// The same members as delay.AbortSignalLike, declared again on purpose (see
// src/delay/types/abortSignalLike.ts for why); a type test keeps them equal.

/**
 * The part of the standard `AbortSignal` that TSSuper uses. The `AbortSignal`
 * of browsers, Node.js, Deno and Bun fits it, however it was made
 * (`controller.signal`, `AbortSignal.timeout()`, `AbortSignal.any()`), so you
 * can pass it as it is. A polyfill or a test double with these members fits it
 * too, and `reason` is optional for signals that don't have one.
 *
 * @remarks
 * TSSuper declares this type instead of using the global `AbortSignal`, so its
 * type declarations compile without the DOM or the Node.js typings. Use it to
 * name a signal in your own code, for example to pass on an optional one. It
 * is the same type as `delay.AbortSignalLike`.
 *
 * @example
 * ```ts
 * import { retry, type AbortSignalLike } from "@thainanluiz/tssuper/async";
 *
 * // Pass an optional signal on, even with exactOptionalPropertyTypes
 * async function load(signal?: AbortSignalLike) {
 *   return retry(() => "loaded", { signal });
 * }
 * console.log(await load()); // => loaded
 * ```
 *
 * @since 0.2.2
 */
export interface AbortSignalLike {
  /**
   * `true` once the signal has been aborted.
   *
   * @since 0.2.2
   */
  readonly aborted: boolean;
  /**
   * The value the signal was aborted with. `retry`, `timeout` and `mapLimit`
   * reject with it or, when it is `undefined`, with an `Error` named
   * `"AbortError"`. Old runtimes and some polyfills leave it `undefined`.
   *
   * @since 0.2.2
   */
  readonly reason?: unknown;
  /**
   * Called with `"abort"` when the work starts, to be notified of an abort.
   *
   * @since 0.2.2
   */
  addEventListener(type: "abort", listener: () => void): void;
  /**
   * Called with `"abort"` and the same listener to stop being notified:
   * `retry`, `timeout` and `mapLimit` call it when their promise settles,
   * however it settles. `debounce` and `throttle` call it only when the signal
   * aborts, since their `cancel()` and `flush()` don't turn them off.
   *
   * @since 0.2.2
   */
  removeEventListener(type: "abort", listener: () => void): void;
}
