/**
 * Shared by the tests of the statistics functions (sum, mean and median, and
 * the forms that replace them in 0.3.0): the messages, the inputs they refuse,
 * and the function under test, read when a test runs.
 */

export const MAX = Number.MAX_VALUE;
export const MIN = Number.MIN_VALUE;

export type ErrorClass = new (message?: string) => Error;

export const elementError = (index: number) => `values[${index}] must be a finite number`;

/** A number as text, telling -0 apart from 0. */
export const show = (value: number) => (Object.is(value, -0) ? "-0" : String(value));

/** What `values` cannot be: only an array is read. */
export const NOT_ARRAYS: ReadonlyArray<readonly [label: string, values: unknown]> = [
  ["undefined", undefined],
  ["null", null],
  ["a number", 1],
  ["a string", "1,2"],
  ["an object with a length", { length: 2, 0: 1, 1: 2 }],
  ["a Float64Array", new Float64Array([1, 2])],
  ["a Set", new Set([1, 2])],
  ["a Map", new Map([[1, 2]])],
];

/** What an element cannot be, besides a number that is not finite. */
export const NOT_NUMBERS: ReadonlyArray<readonly [label: string, element: unknown]> = [
  ["a numeric string", "1"],
  ["null", null],
  ["undefined", undefined],
  ["a boolean", true],
  ["a bigint", 1n],
  ["a symbol", Symbol("1")],
  ["a Number object", new Number(1)],
  ["an array with a number", [1]],
];

export const NOT_FINITE = [NaN, Infinity, -Infinity] as const;

/** The first bad element is the one reported, whatever its kind. */
export const VALIDATION_ORDER: ReadonlyArray<readonly [label: string, values: unknown, type: ErrorClass, message: string]> = [
  ["the first bad element, a NaN before a string", [1, NaN, "x"], RangeError, elementError(1)],
  ["the first bad element, a string before a NaN", [1, "x", NaN], TypeError, elementError(1)],
  ["the first bad element, a hole before a NaN", [1, , NaN], TypeError, elementError(1)],
];

/**
 * The function `name` of the math module, read each time it is called: when it
 * does not exist yet, each test fails on its own, saying so.
 */
export function subject<F extends (...args: never[]) => unknown>(name: string, get: () => F | undefined): F {
  return ((...args: never[]) => {
    const fn = get();
    if (typeof fn !== "function") throw new TypeError(`math.${name} is not a function`);
    return fn(...args);
  }) as F;
}
