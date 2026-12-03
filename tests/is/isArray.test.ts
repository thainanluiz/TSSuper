/**
 * is.isArray answers as Array.isArray does (an array of another realm, a
 * proxy of an array and Array.prototype count), but never throws: a revoked
 * proxy, for which Array.isArray throws a TypeError, gets false. Its answer
 * for every value of the catalog is in guards.test.ts; its types, in
 * tests/types/is.test-d.ts.
 */
import { runInNewContext } from "node:vm";
import { describe, expect, test } from "vitest";
import { ORDINARY } from "../helpers/isValues";
import { is } from "../helpers/subject";

// Read at each call, so a missing function fails each test, not the whole file
const isArray = (value: unknown): boolean => is.isArray(value);

describe("isArray", () => {
  test("should answer as Array.isArray for every ordinary value", () => {
    const different = ORDINARY.filter(({ make }) => {
      const value = make();
      return isArray(value) !== Array.isArray(value);
    }).map((entry) => entry.label);
    expect(different).toEqual([]);
  });

  test("should accept arrays of every kind", () => {
    expect(isArray([])).toBe(true);
    expect(isArray(new Array(5))).toBe(true);
    expect(isArray(Array.from({ length: 2 }))).toBe(true);
    expect(isArray(Array.prototype)).toBe(true);
    expect(isArray(new (class Stack extends Array<number> {})())).toBe(true);
    expect(isArray(new Proxy([1], {}))).toBe(true);
    expect(isArray(runInNewContext("[1, 2]"))).toBe(true);
  });

  test("should reject what only looks like an array", () => {
    expect(isArray({ length: 0 })).toBe(false);
    expect(isArray({ 0: "a", length: 1 })).toBe(false);
    expect(isArray("text")).toBe(false);
    expect(isArray(new Uint8Array(2))).toBe(false);
    expect(isArray(new Set([1]))).toBe(false);
    expect(isArray(Object.create(Array.prototype))).toBe(false);
    expect(isArray((function () {
      return arguments;
    })())).toBe(false);
  });

  test("should give false for a revoked proxy, where Array.isArray throws", () => {
    const { proxy, revoke } = Proxy.revocable([], {});
    revoke();
    expect(() => Array.isArray(proxy)).toThrow(TypeError);
    expect(isArray(proxy)).toBe(false);
  });
});
