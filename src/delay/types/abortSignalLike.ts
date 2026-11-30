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
 * name a signal in your own code, for example to pass on an optional one.
 *
 * @example
 * ```ts
 * import { delay } from "@thainanluiz/tssuper";
 *
 * async function pause(ms: number, signal?: delay.AbortSignalLike) {
 *   // `signal` is typed `AbortSignalLike | undefined`, so this compiles
 *   // even with exactOptionalPropertyTypes
 *   await delay.sleep(ms, { signal });
 * }
 *
 * await pause(100);
 * console.log("done"); // done
 * ```
 *
 * @since 0.2.0
 */
export interface AbortSignalLike {
  /** `true` once the signal has been aborted. */
  readonly aborted: boolean;
  /**
   * The value the signal was aborted with, which becomes the rejection reason
   * of the promise. Old runtimes and some polyfills leave it `undefined`.
   */
  readonly reason?: unknown;
  /** Called with `"abort"` when the work starts, to be notified of an abort. */
  addEventListener(type: "abort", listener: () => void): void;
  /** Called with `"abort"` and the same listener when the work ends, however it ends. */
  removeEventListener(type: "abort", listener: () => void): void;
}
