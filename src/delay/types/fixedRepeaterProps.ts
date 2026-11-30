export type FixedRepeaterProps = {
  /**
   * Function called on every repetition. It can be async: if it returns a
   * promise or another thenable (an object with a `then` method), the next
   * call starts `ms` after this one started or as soon as that promise
   * settles, whichever is later, so calls never overlap. If the callback
   * throws or its promise rejects, the repetitions stop and the returned
   * promise rejects with that error.
   */
  callback: () => unknown;
  /**
   * Time in milliseconds from the start of one call to the start of the next
   * (positive, at most 2147483647). The first call happens `ms` after
   * `fixedRepeater` is called. A call that takes longer than `ms`, including
   * its promise, delays the next one until it finishes.
   */
  ms: number;
  /** Number of times the callback is called (positive integer, at most 9007199254740991). */
  times: number;
};
