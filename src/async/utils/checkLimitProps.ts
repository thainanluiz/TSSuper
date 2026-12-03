import { SIGNAL_MESSAGE, isAbortSignal, type AbortSignalLike } from "../../utils/abortSignal";
import { PROPS_MESSAGE, isProps } from "../../utils/isProps";
import { MS_MESSAGE, isValidDelay } from "../../utils/isValidDelay";
import type { DebounceProps } from "../types/debounceProps";

// A plain literal (2147483647 is MAX_DELAY_MS): bundlers drop an unused
// top-level constant only when it is one
const MAX_WAIT_MESSAGE = "maxWait must be a positive number if defined (at most 2147483647)";

/** The props of debounce or throttle once checked, with the defaults applied. */
type LimitOptions<A extends unknown[], T> = {
  callback: (this: T, ...args: A) => unknown;
  ms: number;
  leading: boolean;
  trailing: boolean;
  maxWait: number | undefined;
  signal: AbortSignalLike | undefined;
};

/**
 * Check the props of debounce or throttle, in the order of the API
 * conventions, and return them with the defaults applied: `leading` defaults
 * to `throttle`, and `trailing` to `true`. Each prop is read once. throttle
 * has no maxWait, so it never reads one.
 */
export function checkLimitProps<A extends unknown[], T>(
  props: DebounceProps<A, T>,
  throttle: boolean
): LimitOptions<A, T> {
  // Validate props before reading it: destructuring null or undefined would
  // throw the engine's own TypeError, whose text differs between engines
  if (!isProps(props)) {
    throw new TypeError(PROPS_MESSAGE);
  }

  // Read each prop once, in the order of the props type. Only undefined takes
  // the default (null is checked below, as a value of the wrong type)
  const { callback, ms, leading = throttle, trailing = true } = props;
  const maxWait = throttle ? undefined : props.maxWait;
  const { signal } = props;

  // Validate that callback is a function
  if (typeof callback !== "function") {
    throw new TypeError("callback must be a function");
  }

  // Validate that ms is a positive number within the timer limit: a value of
  // the wrong type is a TypeError, a number out of range a RangeError
  if (!isValidDelay(ms)) {
    throw typeof ms === "number"
      ? new RangeError(MS_MESSAGE)
      : new TypeError(MS_MESSAGE);
  }

  // Validate that leading and trailing are booleans if defined
  if (typeof leading !== "boolean") {
    throw new TypeError("leading must be a boolean if defined");
  }
  if (typeof trailing !== "boolean") {
    throw new TypeError("trailing must be a boolean if defined");
  }

  // Validate that maxWait is a positive number within the timer limit if
  // defined
  if (maxWait !== undefined && !isValidDelay(maxWait)) {
    throw typeof maxWait === "number"
      ? new RangeError(MAX_WAIT_MESSAGE)
      : new TypeError(MAX_WAIT_MESSAGE);
  }

  // Validate that signal is an abort signal if defined (an aborted signal is
  // valid: it returns a function that never runs)
  if (signal !== undefined && !isAbortSignal(signal)) {
    throw new TypeError(SIGNAL_MESSAGE);
  }

  // The relations, last: maxWait can't be less than ms, and callback must be
  // able to run on one edge at least
  if (maxWait !== undefined && maxWait < ms) {
    throw new RangeError("maxWait must be greater than or equal to ms");
  }
  if (!leading && !trailing) {
    throw new RangeError("leading and trailing must not both be false");
  }

  return { callback, ms, leading, trailing, maxWait, signal };
}
