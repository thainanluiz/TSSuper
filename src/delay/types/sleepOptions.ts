import type { AbortSignalLike } from "../../utils/abortSignal";

export type SleepOptions = {
  /**
   * Optional abort signal, such as `controller.signal`. When it aborts during
   * the wait, the timer is cleared and the promise rejects with the signal's
   * reason; when it is already aborted, the promise is rejected from the
   * start. `undefined` is the same as omitting it.
   */
  signal?: AbortSignalLike | undefined;
};
