// Each module declares its own AbortSignalLike, with the same members (a type
// test keeps them equal). A single declaration shared by two modules would be
// moved to a chunk of its own by the declaration bundler, which then exports
// it from the module namespaces as a value instead of a type.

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
 * is the same type as `async.AbortSignalLike`.
 *
 * @example
 * ```ts
 * import { sleep, type AbortSignalLike } from "@thainanluiz/tssuper/delay";
 *
 * // Pass an optional signal on, even with exactOptionalPropertyTypes
 * async function pause(ms: number, signal?: AbortSignalLike) {
 *   await sleep(ms, { signal });
 * }
 *
 * await pause(100);
 * ```
 *
 * @since 0.2.0
 */
export interface AbortSignalLike {
  /**
   * `true` once the signal has been aborted.
   *
   * @since 0.2.0
   */
  readonly aborted: boolean;
  /**
   * The value the signal was aborted with. The functions of `delay` reject
   * with it or, when it is `undefined`, with an `Error` named `"AbortError"`.
   * Old runtimes and some polyfills leave it `undefined`.
   *
   * @since 0.2.0
   */
  readonly reason?: unknown;
  /**
   * Called with `"abort"` when the work starts, to be notified of an abort.
   *
   * @since 0.2.0
   */
  addEventListener(type: "abort", listener: () => void): void;
  /**
   * Called with `"abort"` and the same listener to stop being notified: the
   * functions of `delay` call it when their promise settles, however it
   * settles, `cancel()` included.
   *
   * @since 0.2.0
   */
  removeEventListener(type: "abort", listener: () => void): void;
}
