/**
 * Values that are not a valid props object: null, primitives, arrays and
 * functions. Every function rejects them with a TypeError. `undefined` is not
 * listed, because randomInt accepts it (its props are optional).
 */
export const NOT_PROPS: ReadonlyArray<readonly [label: string, value: unknown]> =
  [
    ["null", null],
    ["a number", 0],
    ["a string", "x"],
    ["a boolean", true],
    ["a bigint", 1n],
    ["a symbol", Symbol("props")],
    ["an empty array", []],
    ["an array of numbers", [1, 6]],
    ["a function", () => {}],
  ];

/**
 * The same function, typed to accept any props value (or none), so a test can
 * pass input that TypeScript would reject.
 */
export function withAnyProps<R>(fn: (props: never) => R): (props?: unknown) => R {
  return fn as (props?: unknown) => R;
}

/**
 * The same function, typed to accept any arguments (or none), for the
 * functions that take a value and options.
 */
export function withAnyArgs<R>(fn: (...args: never[]) => R): (...args: unknown[]) => R {
  return fn as (...args: unknown[]) => R;
}
