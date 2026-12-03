/**
 * The tests of the binary references in exactSum.ts. The tests of sum, mean,
 * median and their binary forms trust exactSum and exactMean, so these are
 * checked on their own, once.
 */
import { describe, expect, test } from "vitest";
import { exactMean, exactSum } from "./exactSum";
import { fromBits, random } from "./generators";
import { MAX, MIN, show } from "./statistics";

// Half the gap between MAX_VALUE and the next power of two: MAX_VALUE plus
// this is the exact middle between MAX_VALUE and 2^1024 (Infinity)
const HALF_ULP_OF_MAX = 2 ** 970;

// IEEE addition of two doubles is the exact sum rounded once, overflow included
describe("the exact sum used as reference", () => {
  test("should round like IEEE addition on 20,000 seeded pairs", () => {
    const r = random(7);
    const mismatches: string[] = [];
    for (let i = 0; i < 20_000; i++) {
      const a = fromBits(r.next(), r.next());
      const b = i % 2 === 0 ? fromBits(r.next(), r.next()) : a * (r.unit() - 0.5) * 2 ** r.int(-60, 0);
      if (!Number.isFinite(a) || !Number.isFinite(b) || a + b === 0) continue;
      if (!Object.is(exactSum([a, b]), a + b) && mismatches.length < 10) {
        mismatches.push(`${show(a)} + ${show(b)}`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  test("should give the known exact sums", () => {
    expect(exactSum([0.1, 0.2, 0.3])).toBe(0.6);
    expect(exactSum([MAX, MAX, -MAX])).toBe(MAX);
    expect(exactSum([MAX, HALF_ULP_OF_MAX])).toBe(Infinity);
    expect(exactSum([MAX, HALF_ULP_OF_MAX, -MIN])).toBe(MAX);
    expect(exactSum([MIN, MIN, MIN])).toBe(3 * MIN);
    expect(exactSum([-0])).toBe(0);
    expect(() => exactSum([NaN])).toThrow(RangeError);
  });
});

describe("the exact mean used as reference", () => {
  test("should give one value itself, and the IEEE mean of two normal values", () => {
    const r = random(11);
    const mismatches: string[] = [];
    for (let i = 0; i < 20_000; i++) {
      const a = r.finite();
      if (!Object.is(exactMean([a]), a === 0 ? 0 : a) && mismatches.length < 10) mismatches.push(`[${show(a)}]`);
      // (a + b) / 2 is the exact mean rounded once when a + b is finite and
      // normal: halving is then exact
      const b = i % 2 === 0 ? r.finite() : a * r.unit() * 2 ** r.int(-60, 0);
      const total = a + b;
      if (!Number.isFinite(total) || Math.abs(total) < 2 ** -1021) continue;
      if (!Object.is(exactMean([a, b]), total / 2) && mismatches.length < 10) {
        mismatches.push(`[${show(a)}, ${show(b)}]`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  test("should divide the exact sum by a power of two exactly", () => {
    const r = random(12);
    const mismatches: string[] = [];
    for (let i = 0; i < 5000; i++) {
      const values = Array.from({ length: 2 ** r.int(1, 4) }, () => r.wide(-100, 100));
      const expected = exactSum(values) / values.length;
      if (!Object.is(exactMean(values), expected === 0 ? 0 : expected) && mismatches.length < 10) {
        mismatches.push(`[${values.map(show).join(", ")}]`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  test("should give the known exact means", () => {
    expect(exactMean([0.1, 0.2, 0.3])).toBe(0.2);
    expect(exactMean([MAX, MAX])).toBe(MAX);
    expect(exactMean([MIN, 2 * MIN])).toBe(2 * MIN);
    expect(exactMean([-MIN, 0])).toBe(0);
    expect(exactMean([fromBits(0, 1), fromBits(0, 3)])).toBe(2 * MIN);
    expect(() => exactMean([])).toThrow(RangeError);
  });
});
