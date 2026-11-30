/**
 * The members of an abort signal that the helpers below use. It is internal:
 * each module exports its own `AbortSignalLike`, with the same members (see
 * src/delay/types/abortSignalLike.ts for why), and both fit this one.
 */
export interface AbortSignalLike {
  readonly aborted: boolean;
  readonly reason?: unknown;
  addEventListener(type: "abort", listener: () => void): void;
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
