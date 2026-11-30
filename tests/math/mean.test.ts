import { describe, expect, test } from "vitest";
import { expectError } from "../helpers/errors";
import { exactMean, exactSum } from "../helpers/exactSum";
import { arrays, fromBits, random } from "../helpers/generators";
import { withAnyArgs } from "../helpers/props";
import { math } from "../helpers/subject";

const { mean } = math;
const callMean = withAnyArgs(mean);

const ARRAY_ERROR = "values must be a non-empty array";
const elementError = (index: number) => `values[${index}] must be a finite number`;

const MAX = Number.MAX_VALUE;
const MIN = Number.MIN_VALUE;
const SEED = 20261130;

type ErrorClass = new (message?: string) => Error;

/** A number as text, telling -0 apart from 0. */
const show = (value: number) => (Object.is(value, -0) ? "-0" : String(value));

// Seeded arrays, from everyday data to the extremes of the doubles. The mean
// must be the exact mean rounded once on every one of them
const GENERATORS: ReadonlyArray<readonly [name: string, make: () => number[][]]> = [
  ["decimals such as 1234.56", () =>
    arrays(SEED, 2000, [2, 20], (r) => (r.sign() * (r.next() % 100_000_000)) / 100)],
  ["tenths such as 0.3", () => arrays(SEED + 1, 2000, [2, 20], (r) => (r.sign() * r.int(0, 1000)) / 10)],
  ["magnitudes from 2^-60 to 2^60", () => arrays(SEED + 2, 2000, [2, 20], (r) => r.wide(-60, 60))],
  ["1,000 to 6,000 values", () =>
    arrays(SEED + 3, 50, [1000, 6000], (r) => (r.sign() * (r.next() % 100_000_000)) / 100)],
  ["values near MAX_VALUE, whose sum overflows", () =>
    arrays(SEED + 4, 2000, [2, 8], (r) => (r.int(0, 3) === 0 ? -1 : 1) * MAX * (0.5 + r.unit() / 2))],
  ["magnitudes from 2^-1074 to 2^1000", () =>
    arrays(SEED + 5, 2000, [2, 20], (r) => r.sign() * (1 + r.unit()) * 2 ** r.int(-1074, 1000))],
  ["subnormal numbers only", () => arrays(SEED + 6, 2000, [2, 20], (r) => r.sign() * r.int(1, 2 ** 31) * MIN)],
  ["random bits (every finite double)", () => arrays(SEED + 7, 2000, [2, 12], (r) => r.finite())],
  ["a tie in the middle of an ulp", () =>
    arrays(SEED + 8, 2000, [2, 2], (r) => r.sign() * r.int(1, 2 ** 20) * 2 ** r.int(-1074, -1000))],
];

// The arrays where mean and the exact mean differ (at most 10), as text
function disagreements(values: readonly number[][]): string[] {
  const found: string[] = [];
  for (const array of values) {
    const expected = exactMean(array);
    const actual = mean(array);
    if (!Object.is(actual, expected) && found.length < 10) {
      found.push(`mean of ${array.length} values [${array.slice(0, 4).map(show).join(", ")}${array.length > 4 ? ", ..." : ""}] gives ${show(actual)}, the exact mean is ${show(expected)}`);
    }
  }
  return found;
}

describe("mean", () => {
  describe("result", () => {
    test.each<readonly [values: number[], expected: number]>([
      [[5], 5],
      [[1, 2], 1.5],
      [[1, 2, 3, 4], 2.5],
      [[2, 4, 9], 5],
      [[-1, -2], -1.5],
      [[-MAX], -MAX],
    ])("should give the mean of %o: %o", (values, expected) => {
      expect(mean(values)).toBe(expected);
    });

    // The exact mean, rounded once
    test.each<readonly [label: string, values: number[], expected: number]>([
      ["0.1, 0.2 and 0.3 (sum / n would give 0.19999999999999998)", [0.1, 0.2, 0.3], 0.2],
      ["ten times 0.1", Array<number>(10).fill(0.1), 0.1],
      ["1e16, 1 and -1e16", [1e16, 1, -1e16], 1 / 3],
      ["1, 1e100, 1 and -1e100", [1, 1e100, 1, -1e100], 0.5],
      ["MIN_VALUE and 2 * MIN_VALUE, a tie that goes to the even neighbor", [MIN, 2 * MIN], 2 * MIN],
    ])("should give the exact mean, rounded once: %s", (_label, values, expected) => {
      expect(mean(values)).toBe(expected);
    });

    // The mean of finite numbers is finite, even when their sum overflows
    test.each<readonly [label: string, values: number[], expected: number]>([
      ["MAX and MAX", [MAX, MAX], MAX],
      ["MAX three times", [MAX, MAX, MAX], MAX],
      // The estimate from the scaled sum is 1 ulp below MAX here, and the
      // step up to the right answer must stop at MAX, before Infinity
      ["MAX five times", Array<number>(5).fill(MAX), MAX],
      ["-MAX five times", Array<number>(5).fill(-MAX), -MAX],
      ["-MAX and -MAX", [-MAX, -MAX], -MAX],
      ["MAX, MAX and -MAX", [MAX, MAX, -MAX], MAX / 3],
      ["MAX and MAX / 2", [MAX, MAX / 2], MAX * 0.75],
      ["-MAX and MAX", [-MAX, MAX], 0],
      ["MIN_VALUE and MIN_VALUE", [MIN, MIN], MIN],
    ])("should stay finite and exact at the extremes: %s", (_label, values, expected) => {
      expect(mean(values)).toBe(expected);
    });

    test("should give each value itself when they are all equal", () => {
      for (const value of [0.1, 1 / 3, MAX, -MAX, MIN, 1e-300]) {
        expect(mean(Array<number>(7).fill(value))).toBe(value);
      }
    });

    // toBe uses Object.is, so -0 would not match 0
    test.each<readonly [values: number[]]>([
      [[-0]],
      [[-0, -0]],
      [[-0, 0]],
      [[-1, 1]],
      [[-MIN, MIN]],
      // The exact mean is -MIN_VALUE / 2, a tie that rounds to zero
      [[-MIN, 0]],
      [[-MIN, -0]],
    ])("should never return -0: %o", (values) => {
      expect(mean(values)).toBe(0);
    });

    test("should not change the array", () => {
      const values = [3, 1, 2];
      expect(mean(Object.freeze(values))).toBe(2);
      expect(values).toEqual([3, 1, 2]);
    });

    // A spread or apply of this many values overflows the call stack
    test("should take 200,000 values", () => {
      expect(mean(Array.from({ length: 200_000 }, (_, i) => i))).toBe(99_999.5);
      // sum / n would give 0.10000000000000002 here
      expect(mean(Array<number>(200_000).fill(0.1))).toBe(0.1);
    });
  });

  describe("same result as the exact mean", () => {
    test.each(GENERATORS)("should agree on seeded arrays of %s", (_name, make) => {
      expect(disagreements(make())).toEqual([]);
    });
  });

  // The tests above trust exactMean, so it is checked on its own
  describe("the exact mean used as reference", () => {
    test("should give one value itself, and the IEEE mean of two normal values", () => {
      const r = random(11);
      const mismatches: string[] = [];
      for (let i = 0; i < 20_000; i++) {
        const a = r.finite();
        if (!Object.is(exactMean([a]), a === 0 ? 0 : a) && mismatches.length < 10) mismatches.push(`[${show(a)}]`);
        // (a + b) / 2 is the exact mean rounded once when a + b is finite
        // and normal: halving is then exact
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

  describe("values", () => {
    test.each<readonly [string, unknown]>([
      ["undefined", undefined],
      ["null", null],
      ["a number", 1],
      ["a string", "1,2"],
      ["an object with a length", { length: 2, 0: 1, 1: 2 }],
      ["a Float64Array", new Float64Array([1, 2])],
      ["a Set", new Set([1, 2])],
      ["a Map", new Map([[1, 2]])],
    ])("should throw a TypeError if values is %s", (_label, values) => {
      expectError(() => callMean(values), TypeError, ARRAY_ERROR);
    });

    test("should throw a TypeError if called without values", () => {
      expectError(() => callMean(), TypeError, ARRAY_ERROR);
    });

    test("should throw a RangeError if values is empty", () => {
      expectError(() => mean([]), RangeError, ARRAY_ERROR);
    });

    test("should refuse a generator without reading it", () => {
      let read = 0;
      function* numbers() {
        read++;
        yield 1;
      }
      expectError(() => callMean(numbers()), TypeError, ARRAY_ERROR);
      expect(read).toBe(0);
    });

    test("should accept a subclass of Array", () => {
      class Values extends Array<number> {}
      expect(mean(Values.from([1, 2, 6]))).toBe(3);
    });
  });

  describe("elements", () => {
    test.each<readonly [string, unknown]>([
      ["a numeric string", "1"],
      ["null", null],
      ["undefined", undefined],
      ["a boolean", true],
      ["a bigint", 1n],
      ["a symbol", Symbol("1")],
      ["a Number object", new Number(1)],
      ["an array with a number", [1]],
    ])("should throw a TypeError if an element is %s", (_label, element) => {
      expectError(() => callMean([element]), TypeError, elementError(0));
      expectError(() => callMean([1, 2, element]), TypeError, elementError(2));
    });

    test.each([NaN, Infinity, -Infinity])("should throw a RangeError if an element is %o", (element) => {
      expectError(() => callMean([element]), RangeError, elementError(0));
      expectError(() => callMean([1, element, 3]), RangeError, elementError(1));
    });

    test("should throw a TypeError for a hole of a sparse array", () => {
      expectError(() => callMean([1, , 3]), TypeError, elementError(1));
      expectError(() => callMean(new Array(3)), TypeError, elementError(0));
    });

    test("should name the last index of a long array", () => {
      const values = Array<number>(200_000).fill(1);
      values[199_999] = Infinity;
      expectError(() => mean(values), RangeError, elementError(199_999));
    });
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown, ErrorClass, string]>([
      ["the first bad element, a NaN before a string", [1, NaN, "x"], RangeError, elementError(1)],
      ["the first bad element, a string before a NaN", [1, "x", NaN], TypeError, elementError(1)],
      ["the first bad element, a hole before a NaN", [1, , NaN], TypeError, elementError(1)],
    ])("should report %s", (_label, values, type, message) => {
      expectError(() => callMean(values), type, message);
    });
  });
});
