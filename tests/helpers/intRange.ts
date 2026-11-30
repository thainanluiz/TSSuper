/**
 * The validation of a random integer range, `{ min?, max? }` with the defaults
 * 0 and 10: its messages and the tables of invalid input. Every function that
 * takes such a range must reject the same input with the same error class
 * and message, so each of them runs these tables.
 */

type ErrorClass = new (message?: string) => Error;

export const PROPS_ERROR = "props must be an object if defined";
export const MIN_ERROR =
  "min must be a safe integer (between -9007199254740991 and 9007199254740991)";
export const MAX_ERROR =
  "max must be a safe integer (between -9007199254740991 and 9007199254740991)";
export const ORDER_ERROR = "min must be less than or equal to max";
export const SPAN_ERROR = "max - min must be at most 9007199254740991";

/** The note an error about both bounds ends with when one was omitted. */
export const MAX_DEFAULT = " (max defaults to 10)";
export const MIN_DEFAULT = " (min defaults to 0)";

const MAX_SAFE = Number.MAX_SAFE_INTEGER;

/** Values of the wrong type for a bound: a TypeError. */
export const NOT_NUMBERS: ReadonlyArray<readonly [label: string, value: unknown]> = [
  ["a numeric string", "1"],
  ["null", null],
  ["a boolean", true],
  ["a bigint", 1n],
];

/** Numbers that are not safe integers: a RangeError. */
export const NOT_SAFE_INTEGERS: readonly number[] = [
  NaN,
  Infinity,
  -Infinity,
  2.5,
  2 ** 53,
  -(2 ** 53),
  1e300,
  -Number.MAX_VALUE,
];

/**
 * Each bound, with its message and props that set it to a value while the
 * other bound stays valid.
 */
export const BOUNDS: ReadonlyArray<
  readonly [field: string, message: string, propsWith: (value: unknown) => unknown]
> = [
  ["min", MIN_ERROR, (min) => ({ min, max: 10 })],
  ["max", MAX_ERROR, (max) => ({ min: 0, max })],
];

/** min greater than max, with the message each case gives. */
export const ORDER_CASES: ReadonlyArray<
  readonly [label: string, props: { min?: number; max?: number }, message: string]
> = [
  ["both given", { min: 5, max: 1 }, ORDER_ERROR],
  ["max omitted", { min: 15 }, ORDER_ERROR + MAX_DEFAULT],
  ["max undefined", { min: 15, max: undefined }, ORDER_ERROR + MAX_DEFAULT],
  ["min omitted", { max: -5 }, ORDER_ERROR + MIN_DEFAULT],
  ["min undefined", { min: undefined, max: -5 }, ORDER_ERROR + MIN_DEFAULT],
];

/** max - min above Number.MAX_SAFE_INTEGER, with the message each case gives. */
export const SPAN_CASES: ReadonlyArray<
  readonly [label: string, props: { min?: number; max?: number }, message: string]
> = [
  ["both given", { min: -1, max: MAX_SAFE }, SPAN_ERROR],
  ["whole safe range", { min: -MAX_SAFE, max: MAX_SAFE }, SPAN_ERROR],
  ["max omitted", { min: -MAX_SAFE }, SPAN_ERROR + MAX_DEFAULT],
  ["max omitted, at the edge", { min: -9007199254740982 }, SPAN_ERROR + MAX_DEFAULT],
  ["max undefined", { min: -MAX_SAFE, max: undefined }, SPAN_ERROR + MAX_DEFAULT],
];

/** Input with more than one problem, and the error that must come first. */
export const ORDER_OF_CHECKS: ReadonlyArray<
  readonly [label: string, props: unknown, type: ErrorClass, message: string]
> = [
  ["props before the fields", Object.assign([], { min: "a" }), TypeError, PROPS_ERROR],
  ["the type of min before max", { min: "a", max: NaN }, TypeError, MIN_ERROR],
  ["the range of min before the type of max", { min: 2.5, max: "a" }, RangeError, MIN_ERROR],
  ["an unsafe min before the relation", { min: 2 ** 60, max: 1 }, RangeError, MIN_ERROR],
  ["the type of max before the relation", { min: 15, max: "a" }, TypeError, MAX_ERROR],
  ["an unsafe max before the relation", { min: 15, max: -(2 ** 60) }, RangeError, MAX_ERROR],
];
