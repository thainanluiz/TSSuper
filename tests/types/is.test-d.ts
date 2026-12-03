/**
 * Type tests of the is module. They are checked by `npm run typecheck`, not
 * run by the test runner: a failing assertion is a compile error.
 *
 * A guard narrows both branches of an if, so both are checked. The rule of
 * the module: the type a guard narrows to holds only values it accepts, so
 * the else branch keeps every type a rejected value may have. A type that
 * changes between TypeScript versions (the else branch of isDefined and
 * isNonNullable for unknown) is not checked.
 */
import { is, tssuper } from "../helpers/subject";
import type { Equal, Expect } from "../helpers/types";

interface Config {
  url: string;
  retries?: number;
}
class Point {
  x = 1;
}

// The signatures: one value in, a type predicate out; assert has asserts
export type Signatures = [
  Expect<Equal<typeof is.isDefined, <T>(value: T) => value is T & ({} | null)>>,
  Expect<Equal<typeof is.isNonNullable, <T>(value: T) => value is NonNullable<T>>>,
  Expect<Equal<typeof is.assert, (value: unknown, message?: string | (() => string)) => asserts value>>,
  Expect<Equal<Parameters<typeof is.isArray>["length"], 1>>,
  Expect<Equal<Parameters<typeof is.isPlainObject>["length"], 1>>,
];

export function guardMistakes() {
  // @ts-expect-error a guard takes a value
  is.isDefined();
  // @ts-expect-error a guard takes one value only
  is.isArray([], 0);
  // @ts-expect-error a guard takes one value only
  is.isPlainObject({}, { strict: true });
}

// isDefined: only undefined goes to the else branch; null stays
export function definedBranches(value: string | null | undefined, anything: unknown) {
  if (is.isDefined(value)) {
    const check: Expect<Equal<typeof value, string | null>> = true;
    return check;
  }
  const check: Expect<Equal<typeof value, undefined>> = true;
  if (is.isDefined(anything)) {
    const narrowed: Expect<Equal<typeof anything, {} | null>> = true;
    return narrowed;
  }
  return check;
}

export function definedLiterals(value: 0 | "" | false | null | undefined) {
  if (is.isDefined(value)) {
    const check: Expect<Equal<typeof value, 0 | "" | false | null>> = true;
    return check;
  }
  const check: Expect<Equal<typeof value, undefined>> = true;
  return check;
}

// In a generic function, the narrowed value is still a T
export function definedGeneric<T>(value: T | undefined, fallback: T): T {
  if (is.isDefined(value)) return value;
  return fallback;
}

// isNonNullable: undefined and null go to the else branch
export function nonNullableBranches(value: string | null | undefined, anything: unknown) {
  if (is.isNonNullable(value)) {
    const check: Expect<Equal<typeof value, string>> = true;
    return check;
  }
  const check: Expect<Equal<typeof value, null | undefined>> = true;
  if (is.isNonNullable(anything)) {
    const narrowed: Expect<Equal<typeof anything, {}>> = true;
    return narrowed;
  }
  return check;
}

export function nonNullableGeneric<T>(value: T | null | undefined, fallback: T): T {
  if (is.isNonNullable(value)) return value;
  return fallback;
}

// isArray: unknown[] instead of the any[] of Array.isArray, and a readonly
// array leaves the union
export function arrayBranches(anything: unknown, words: string | readonly string[]) {
  if (is.isArray(anything)) {
    const check: Expect<Equal<typeof anything, unknown[]>> = true;
    // Goes where a mutable array is expected
    const mutable: unknown[] = anything;
    return [check, mutable];
  }
  if (is.isArray(words)) {
    const check: Expect<Equal<typeof words, readonly string[]>> = true;
    return check;
  }
  const check: Expect<Equal<typeof words, string>> = true;
  return check;
}

export function arrayUnions(value: number[] | Set<number> | string, pair: readonly [number, string] | number) {
  if (is.isArray(value)) {
    const check: Expect<Equal<typeof value, number[]>> = true;
    return check;
  }
  const rest: Expect<Equal<typeof value, Set<number> | string>> = true;
  if (is.isArray(pair)) {
    const check: Expect<Equal<typeof pair, readonly [number, string]>> = true;
    return check;
  }
  const number: Expect<Equal<typeof pair, number>> = true;
  return [rest, number];
}

// An Iterable may be an array or not, so the else branch keeps it
export function arrayIterable(value: Iterable<number> | string) {
  if (is.isArray(value)) {
    const array: readonly unknown[] = value;
    return array;
  }
  const check: Expect<Equal<typeof value, string | Iterable<number>>> = true;
  return check;
}

export function arrayAny(value: any) {
  if (is.isArray(value)) {
    const check: Expect<Equal<typeof value, any>> = true;
    return check;
  }
  return value;
}

export function arrayGeneric<T>(value: T, fallback: T): T {
  if (is.isArray(value)) return value;
  return fallback;
}

// isPlainObject: a record of unknown values, which keeps the properties of
// an object type of the union and drops the primitives
export function plainBranches(anything: unknown, config: Config | string) {
  if (is.isPlainObject(anything)) {
    const check: Expect<Equal<typeof anything, Record<PropertyKey, unknown>>> = true;
    return check;
  }
  const rest: Expect<Equal<typeof anything, unknown>> = true;
  if (is.isPlainObject(config)) {
    const check: Expect<Equal<typeof config, Config & Record<PropertyKey, unknown>>> = true;
    const url: string = config.url;
    return [check, url];
  }
  // A Config is an interface: an instance of a class may be one, and not plain
  const elseBranch: Expect<Equal<typeof config, string | Config>> = true;
  return [rest, elseBranch];
}

// The else branch keeps every object type: an instance of a class may have
// the shape of an object literal type and still not be plain
export function plainKeepsObjectTypes(shape: { a: number } | string, other: Date | Point | string) {
  if (is.isPlainObject(shape)) {
    const check: Expect<Equal<typeof shape, { a: number } & Record<PropertyKey, unknown>>> = true;
    return check;
  }
  const shapeElse: Expect<Equal<typeof shape, string | { a: number }>> = true;
  if (is.isPlainObject(other)) return shapeElse;
  const otherElse: Expect<Equal<typeof other, string | Date | Point>> = true;
  return otherElse;
}

export function plainWide(value: object, empty: {}) {
  if (!is.isPlainObject(value)) {
    const check: Expect<Equal<typeof value, object>> = true;
    return check;
  }
  if (is.isPlainObject(empty)) {
    const check: Expect<Equal<typeof empty, Record<PropertyKey, unknown>>> = true;
    return check;
  }
  const check: Expect<Equal<typeof empty, {}>> = true;
  return check;
}

// The one type the else branch drops: a Record type, which no class
// instance has without an object type in between
export function plainRecord(value: Record<PropertyKey, unknown> | string) {
  if (!is.isPlainObject(value)) {
    const check: Expect<Equal<typeof value, string>> = true;
    return check;
  }
  return value;
}

export function plainAny(value: any) {
  if (is.isPlainObject(value)) {
    const check: Expect<Equal<typeof value, any>> = true;
    return check;
  }
  return value;
}

export function plainGeneric<T>(value: T, fallback: T): T {
  if (is.isPlainObject(value)) return value;
  return fallback;
}

// Callbacks of the array methods
declare const maybeNumbers: Array<number | undefined>;
declare const maybeNulls: Array<number | null | undefined>;
declare const mixed: Array<number | number[] | string[]>;
declare const entries: Array<Config | string>;

export function callbacks() {
  return {
    defined: maybeNumbers.filter(is.isDefined),
    nonNullable: maybeNulls.filter(is.isNonNullable),
    arrays: mixed.filter(is.isArray),
    firstArray: mixed.find(is.isArray),
    configs: entries.filter(is.isPlainObject),
    detached: maybeNumbers.filter(tssuper.is.isDefined),
  };
}

type Callbacks = ReturnType<typeof callbacks>;

export type CallbackResults = [
  Expect<Equal<Callbacks["defined"], number[]>>,
  Expect<Equal<Callbacks["nonNullable"], number[]>>,
  Expect<Equal<Callbacks["arrays"], (number[] | string[])[]>>,
  Expect<Equal<Callbacks["firstArray"], number[] | string[] | undefined>>,
  Expect<Equal<Callbacks["configs"], (Config & Record<PropertyKey, unknown>)[]>>,
  Expect<Equal<Callbacks["detached"], number[]>>,
];

export function everyNarrows(values: Array<number | undefined>) {
  if (values.every(is.isDefined)) {
    const check: Expect<Equal<typeof values, number[]>> = true;
    return check;
  }
  return values;
}

// A guard taken out of the namespace still narrows
export function destructuredGuard(value: string | undefined) {
  const { isDefined } = is;
  if (isDefined(value)) {
    const check: Expect<Equal<typeof value, string>> = true;
    return check;
  }
  return value;
}

// assert narrows what follows the call by the value given to it
export function assertNarrows(maybe: string | undefined, anything: unknown, flag: 0 | 1 | "" | "a") {
  is.assert(maybe);
  const string: Expect<Equal<typeof maybe, string>> = true;
  is.assert(anything);
  const nonNullish: Expect<Equal<typeof anything, {}>> = true;
  is.assert(flag, "flag must be set");
  const truthy: Expect<Equal<typeof flag, 1 | "a">> = true;
  return [string, nonNullish, truthy];
}

export function assertConditions(value: unknown, count: number | undefined, input: unknown) {
  is.assert(typeof value === "string", () => "value must be a string");
  const string: Expect<Equal<typeof value, string>> = true;
  // A check of undefined keeps 0, which assert(count) would reject
  is.assert(count !== undefined);
  const number: Expect<Equal<typeof count, number>> = true;
  is.assert(is.isPlainObject(input), "input must be an object");
  const record: Expect<Equal<typeof input, Record<PropertyKey, unknown>>> = true;
  return [string, number, record];
}

// The forms of a call that narrow: through the namespace, through the root
// and through an alias with the type of assert
export function assertForms(first: string | undefined, second: string | undefined, third: string | undefined) {
  tssuper.is.assert(first);
  const root: Expect<Equal<typeof first, string>> = true;
  const own: typeof is.assert = is.assert;
  own(second);
  const alias: Expect<Equal<typeof second, string>> = true;
  is.assert(third);
  const namespace: Expect<Equal<typeof third, string>> = true;
  return [root, alias, namespace];
}

// An assertion function must be called through a name with an explicit
// type (TS2775), so these forms do not compile; the docs say so
export function assertFormsThatFail(value: string | undefined) {
  const { assert } = is;
  // @ts-expect-error assert taken out of the namespace has no explicit type
  assert(value);
  const loose = is.assert;
  // @ts-expect-error an alias without the type of assert
  loose(value);
}

export function assertMistakes(value: unknown) {
  is.assert(value, "a string");
  is.assert(value, () => "a function that gives a string");
  is.assert(value, undefined);
  // @ts-expect-error the message is text, not a number
  is.assert(value, 404);
  // @ts-expect-error null is not a message
  is.assert(value, null);
  // @ts-expect-error the function of the message gives a string
  is.assert(value, () => 404);
  // @ts-expect-error the function of the message takes no arguments
  is.assert(value, (reason: string) => reason);
  // @ts-expect-error assert takes a value
  is.assert();
}
