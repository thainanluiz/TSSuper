import { type AbortSignalLike, abortReason } from "../../utils/abortSignal";

/**
 * Start a delay from input that is already validated: the core shared by
 * `fixedDelay` and `sleep`.
 *
 * The promise resolves after `ms`, after `breakAt` if that is shorter, or when
 * `cancel` is called, with the elapsed time in milliseconds if `returnElapsed`
 * is true and with undefined otherwise. If `signal` aborts first, the timers
 * are cleared and the promise rejects with the signal's reason (see
 * `abortReason`). If the signal is already aborted, the promise is rejected
 * from the start, no timer or listener is added and `cancel` does nothing.
 * However the delay ends, the abort listener is removed.
 */
export function startDelay(
  ms: number,
  breakAt: number | undefined,
  returnElapsed: boolean | undefined,
  signal: AbortSignalLike | undefined
): { promise: Promise<number | void>; cancel: () => void } {
  // Like fetch: an aborted signal is not invalid input, so it rejects the
  // promise instead of throwing
  if (signal !== undefined && signal.aborted) {
    return { promise: Promise.reject(abortReason(signal)), cancel: () => {} };
  }

  const startTime = Date.now();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let breakTimeoutId: ReturnType<typeof setTimeout> | undefined;
  let settled = false;
  let removeListener = () => {};
  let resolvePromise!: (value: number | void) => void;
  let rejectPromise!: (reason: unknown) => void;

  const promise = new Promise<number | void>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });

  // Settle the promise once, however the delay ends. Every pending timer is
  // cleared (so none keeps the process alive) and the abort listener is
  // removed (so a long-lived signal does not keep a listener per delay).
  // Later calls, such as cancel after an abort, do nothing.
  const settle = (outcome: () => void) => {
    if (settled) return;
    settled = true;
    clearTimeout(timeoutId);
    clearTimeout(breakTimeoutId);
    removeListener();
    outcome();
  };

  const finish = () => settle(() => resolvePromise(returnElapsed ? Date.now() - startTime : undefined));

  timeoutId = setTimeout(finish, ms);

  if (breakAt !== undefined) {
    breakTimeoutId = setTimeout(finish, breakAt);
  }

  if (signal !== undefined) {
    // The reason is read from the signal, not from the event: polyfills may
    // call the listener without one
    const onAbort = () => settle(() => rejectPromise(abortReason(signal)));
    signal.addEventListener("abort", onAbort);
    removeListener = () => signal.removeEventListener("abort", onAbort);
  }

  return { promise, cancel: finish };
}
