/**
 * is.isDefined: false for undefined only, so null and every falsy value are
 * defined. It does not look inside the value, so it cannot throw. Its answer
 * for every value of the catalog is in guards.test.ts; its types, in
 * tests/types/is.test-d.ts.
 */
import { describe, expect, test } from "vitest";
import { is } from "../helpers/subject";

// Read at each call, so a missing function fails each test, not the whole file
const isDefined = (value: unknown): boolean => is.isDefined(value);

// Defined, though falsy
const FALSY: ReadonlyArray<readonly [label: string, value: unknown]> = [
  ["false", false],
  ["0", 0],
  ["-0", -0],
  ["NaN", Number.NaN],
  ["an empty string", ""],
  ["0n", 0n],
];

describe("isDefined", () => {
  test("should give false for undefined only", () => {
    expect(isDefined(undefined)).toBe(false);
    expect(isDefined(void 0)).toBe(false);
    expect(isDefined([][0])).toBe(false);
    expect(isDefined(null)).toBe(true);
  });

  test.each(FALSY)("should give true for %s", (_label, value) => {
    expect(isDefined(value)).toBe(true);
  });

  test("should drop only the undefined items when given to filter", () => {
    const values = [0, undefined, null, "", undefined, Number.NaN];
    expect(values.filter(is.isDefined)).toEqual([0, null, "", Number.NaN]);
  });
});
