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

/** Message of the `TypeError` for an invalid `signal`, shared by every function that takes one. */
export const SIGNAL_MESSAGE = "signal must be an AbortSignal if defined";

/**
 * Whether a value can be used as an abort signal: an object with a boolean
 * `aborted` and `addEventListener` and `removeEventListener` methods. The
 * check is structural, not `instanceof AbortSignal`, so it needs no global,
 * works across realms and accepts polyfills. It rejects an `AbortController`
 * (passed instead of its `signal`) and a plain `EventTarget` (no `aborted`).
 */
export function isAbortSignal(value: unknown): value is AbortSignalLike {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { aborted?: unknown; addEventListener?: unknown; removeEventListener?: unknown };
  return (
    typeof candidate.aborted === "boolean" &&
    typeof candidate.addEventListener === "function" &&
    typeof candidate.removeEventListener === "function"
  );
}

/**
 * The value to reject with when a signal aborts: `signal.reason` as it is,
 * falsy values such as `null` or `0` included, or, when it is `undefined` (old
 * runtimes and polyfills), an `Error` named `"AbortError"` with the message
 * `This operation was aborted`, the text of the standard AbortError.
 */
export function abortReason(signal: AbortSignalLike): unknown {
  if (signal.reason !== undefined) return signal.reason;
  const error = new Error("This operation was aborted");
  error.name = "AbortError";
  return error;
}
