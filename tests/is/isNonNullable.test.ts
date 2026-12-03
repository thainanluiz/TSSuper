/**
 * is.isNonNullable: false for undefined and null only, so every falsy value
 * other than those is kept. It does not look inside the value, so it cannot
 * throw. Its answer for every value of the catalog is in guards.test.ts; its
 * types, in tests/types/is.test-d.ts.
 */
import { describe, expect, test } from "vitest";
import { is } from "../helpers/subject";

// Read at each call, so a missing function fails each test, not the whole file
const isNonNullable = (value: unknown): boolean => is.isNonNullable(value);

// Not nullish, though falsy
const FALSY: ReadonlyArray<readonly [label: string, value: unknown]> = [
  ["false", false],
  ["0", 0],
  ["-0", -0],
  ["NaN", Number.NaN],
  ["an empty string", ""],
  ["0n", 0n],
];

describe("isNonNullable", () => {
  test("should give false for undefined and null only", () => {
    expect(isNonNullable(undefined)).toBe(false);
    expect(isNonNullable(null)).toBe(false);
  });

  test.each(FALSY)("should give true for %s", (_label, value) => {
    expect(isNonNullable(value)).toBe(true);
  });

  test("should drop the undefined and null items when given to filter", () => {
    const values = [0, undefined, null, "", false, Number.NaN];
    expect(values.filter(is.isNonNullable)).toEqual([0, "", false, Number.NaN]);
  });
});
