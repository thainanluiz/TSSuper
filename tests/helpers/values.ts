/**
 * Values of the wrong type for a number argument or field: every function
 * rejects them with a TypeError. `undefined` is not listed, because an
 * optional field takes its default; a test of a required argument adds it.
 */
export const NOT_NUMBERS: ReadonlyArray<readonly [label: string, value: unknown]> = [
  ["a numeric string", "1"],
  ["null", null],
  ["a boolean", true],
  ["a bigint", 1n],
  ["a symbol", Symbol("1")],
  ["a Number object", new Number(1)],
  ["an array with a number", [1]],
];
