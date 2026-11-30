import { PROPS_MESSAGE, isProps } from "../../utils/isProps";
import type { RandomIntProps } from "../types/randomIntProps";

const DEFAULT_MIN = 0;
const DEFAULT_MAX = 10;
// Number.MAX_SAFE_INTEGER, written out. Bundlers drop an unused top-level
// constant only when it is a plain literal: one built from a property read or
// a template stays in the bundle of an app that imports only another function
// of this module.
const MAX_SAFE = 9007199254740991;
const SAFE_RANGE = "between -9007199254740991 and 9007199254740991";

/**
 * Validate the props of randomInt (and of secureRandomInt, which shares them)
 * and return the bounds, with the defaults applied: min 0 and max 10. Same
 * checks, order and messages for every function that uses it. On return,
 * both bounds are safe integers with min <= max and max - min at most
 * 9007199254740991, so max - min + 1 is an exact integer from 1 to 2^53.
 */
export function intRange(props: RandomIntProps): { min: number; max: number } {
  // Validate props before reading it: destructuring null would throw the
  // engine's own TypeError, whose text differs between engines
  if (!isProps(props)) {
    throw new TypeError(`${PROPS_MESSAGE} if defined`);
  }

  // An omitted bound (absent or undefined) takes its default
  const { min: givenMin, max: givenMax } = props;
  const min = givenMin === undefined ? DEFAULT_MIN : givenMin;
  const max = givenMax === undefined ? DEFAULT_MAX : givenMax;

  // Each bound must be a safe integer: a value of the wrong type is a
  // TypeError, a number that is not a safe integer is a RangeError
  if (!Number.isSafeInteger(min)) {
    const message = `min must be a safe integer (${SAFE_RANGE})`;
    throw typeof min === "number"
      ? new RangeError(message)
      : new TypeError(message);
  }

  if (!Number.isSafeInteger(max)) {
    const message = `max must be a safe integer (${SAFE_RANGE})`;
    throw typeof max === "number"
      ? new RangeError(message)
      : new TypeError(message);
  }

  // An error about the relation between the bounds explains the default of
  // an omitted one (both omitted always pass)
  const defaultNote =
    givenMax === undefined
      ? ` (max defaults to ${DEFAULT_MAX})`
      : givenMin === undefined
        ? ` (min defaults to ${DEFAULT_MIN})`
        : "";

  if (min > max) {
    throw new RangeError(`min must be less than or equal to max${defaultNote}`);
  }

  // With safe bounds, the true difference is an integer up to about 2^54, and
  // any value above MAX_SAFE rounds to at least 2^53, so this check is exact
  if (max - min > MAX_SAFE) {
    throw new RangeError(`max - min must be at most ${MAX_SAFE}${defaultNote}`);
  }

  return { min, max };
}
