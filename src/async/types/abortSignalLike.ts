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
 * async function loadText(url: string, signal?: AbortSignalLike): Promise<string> {
 *   // `signal` is typed `AbortSignalLike | undefined`, so this compiles
 *   // even with exactOptionalPropertyTypes
 *   const response = await retry((attempt, taskSignal) => fetch(url, { signal: taskSignal }), { signal });
 *   return response.text();
 * }
 * ```
 *
 * @since 0.2.2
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
