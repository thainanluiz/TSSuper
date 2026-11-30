import { describe, expect, test } from "vitest";
import { expectError } from "../helpers/errors";
import { exactMean } from "../helpers/exactSum";
import { arrays, random } from "../helpers/generators";
import { withAnyArgs } from "../helpers/props";
import { math } from "../helpers/subject";

const { median } = math;
const callMedian = withAnyArgs(median);

const ARRAY_ERROR = "values must be a non-empty array";
const elementError = (index: number) => `values[${index}] must be a finite number`;

const MAX = Number.MAX_VALUE;
const MIN = Number.MIN_VALUE;
const SEED = 20261130;

type ErrorClass = new (message?: string) => Error;

/** A number as text, telling -0 apart from 0. */
const show = (value: number) => (Object.is(value, -0) ? "-0" : String(value));

/**
 * Reference median: the middle value of a sorted copy, or the exact mean of
 * the two middle values rounded once. Never -0.
 */
function referenceMedian(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const result =
    sorted.length % 2 === 1
      ? (sorted[middle] as number)
      : exactMean([sorted[middle - 1] as number, sorted[middle] as number]);
  return result === 0 ? 0 : result;
}

// Seeded arrays of odd and even lengths, with repeated values and zeros
const GENERATORS: ReadonlyArray<readonly [name: string, make: () => number[][]]> = [
  ["decimals such as 1234.56", () =>
    arrays(SEED, 2000, [1, 21], (r) => (r.sign() * (r.next() % 100_000_000)) / 100)],
  ["small integers, with repeats", () => arrays(SEED + 1, 2000, [1, 21], (r) => r.int(-5, 5))],
  ["random bits (every finite double)", () => arrays(SEED + 2, 2000, [1, 21], (r) => r.finite())],
  ["values near MAX_VALUE", () =>
    arrays(SEED + 3, 2000, [1, 9], (r) => r.sign() * MAX * (0.5 + r.unit() / 2))],
  ["subnormal numbers", () => arrays(SEED + 4, 2000, [1, 9], (r) => r.sign() * r.int(0, 7) * MIN)],
];

describe("median", () => {
  describe("result", () => {
    test.each<readonly [values: number[], expected: number]>([
      [[5], 5],
      [[3, 1, 2], 2],
      [[-5, 0, 5], 0],
      [[1, 2], 1.5],
      [[4, 1, 3, 2], 2.5],
      [[1, 1, 2, 2], 1.5],
      [[7, 7, 7], 7],
      [[-3, -1, -2], -2],
    ])("should give the median of %o: %o", (values, expected) => {
      expect(median(values)).toBe(expected);
    });

    // The default sort of an array compares text: [10, 9, 1].sort() is [1, 10, 9]
    test.each<readonly [values: number[], expected: number]>([
      [[10, 9, 1], 9],
      [[100, 20, 3], 20],
      [[2, 10, 1], 2],
      [[-10, -9, 1], -9],
      [[10, 9, 1, 2], 5.5],
      [[1e21, 2, 3e-7], 2],
    ])("should sort numerically, not as text: %o gives %o", (values, expected) => {
      expect(median(values)).toBe(expected);
    });

    // The exact midpoint of the two middle values, rounded once, even when
    // their sum overflows or is below the smallest normal number
    test.each<readonly [label: string, values: number[], expected: number]>([
      ["MAX and MAX", [MAX, MAX], MAX],
      ["-MAX and -MAX", [-MAX, -MAX], -MAX],
      ["-MAX and MAX", [-MAX, MAX], 0],
      ["MAX and MAX / 2", [MAX, MAX / 2], MAX * 0.75],
      ["MIN_VALUE and MIN_VALUE", [MIN, MIN], MIN],
      ["MIN_VALUE and 2 * MIN_VALUE, a tie that goes to the even neighbor", [MIN, 2 * MIN], 2 * MIN],
      ["0.1 and 0.2", [0.2, 0.1], 0.15000000000000002],
    ])("should give the exact midpoint of an even count: %s", (_label, values, expected) => {
      expect(median(values)).toBe(expected);
    });

    // toBe uses Object.is, so -0 would not match 0
    test.each<readonly [values: number[]]>([
      [[-0]],
      [[-0, -0]],
      [[-0, 0]],
      [[0, -0, -0]],
      [[-1, -0, 1]],
      [[-1, 1]],
      // The exact midpoint is -MIN_VALUE / 2, a tie that rounds to zero
      [[-MIN, 0]],
    ])("should never return -0: %o", (values) => {
      expect(median(values)).toBe(0);
    });

    test("should not change the array, frozen or not", () => {
      const values = [3, 1, 2, 10];
      expect(median(values)).toBe(2.5);
      expect(values).toEqual([3, 1, 2, 10]);
      expect(median(Object.freeze([10, 9, 1]))).toBe(9);
    });

    // A spread or apply of this many values overflows the call stack
    test("should take 200,000 values", () => {
      const values = random(SEED).shuffle(Array.from({ length: 200_000 }, (_, i) => i));
      expect(median(values)).toBe(99_999.5);
      expect(median([...values, 200_000])).toBe(100_000);
    });
  });

  describe("same result as the reference median", () => {
    test.each(GENERATORS)("should agree on 2,000 seeded arrays of %s", (_name, make) => {
      const found: string[] = [];
      for (const values of make()) {
        const expected = referenceMedian(values);
        const actual = median(values);
        if (!Object.is(actual, expected) && found.length < 10) {
          found.push(`median([${values.map(show).join(", ")}]) gives ${show(actual)}, expected ${show(expected)}`);
        }
      }
      expect(found).toEqual([]);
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
      expectError(() => callMedian(values), TypeError, ARRAY_ERROR);
    });

    test("should throw a TypeError if called without values", () => {
      expectError(() => callMedian(), TypeError, ARRAY_ERROR);
    });

    test("should throw a RangeError if values is empty", () => {
      expectError(() => median([]), RangeError, ARRAY_ERROR);
    });

    test("should refuse a generator without reading it", () => {
      let read = 0;
      function* numbers() {
        read++;
        yield 1;
      }
      expectError(() => callMedian(numbers()), TypeError, ARRAY_ERROR);
      expect(read).toBe(0);
    });

    test("should accept a subclass of Array", () => {
      class Values extends Array<number> {}
      expect(median(Values.from([3, 1, 2]))).toBe(2);
    });
  });

  // A copy into a Float64Array would turn "3" into 3 and null into 0 without
  // a word, so the elements are checked before the copy
  describe("elements", () => {
    test.each<readonly [string, unknown]>([
      ["a numeric string", "3"],
      ["null", null],
      ["undefined", undefined],
      ["a boolean", true],
      ["a bigint", 1n],
      ["a symbol", Symbol("1")],
      ["a Number object", new Number(1)],
      ["an array with a number", [1]],
    ])("should throw a TypeError if an element is %s", (_label, element) => {
      expectError(() => callMedian([element]), TypeError, elementError(0));
      expectError(() => callMedian([1, 2, element]), TypeError, elementError(2));
    });

    test.each([NaN, Infinity, -Infinity])("should throw a RangeError if an element is %o", (element) => {
      expectError(() => callMedian([element]), RangeError, elementError(0));
      expectError(() => callMedian([1, element, 3]), RangeError, elementError(1));
    });

    test("should throw a TypeError for a hole of a sparse array", () => {
      expectError(() => callMedian([1, , 3]), TypeError, elementError(1));
      expectError(() => callMedian(new Array(3)), TypeError, elementError(0));
    });

    test("should name the last index of a long array", () => {
      const values = Array<number>(200_000).fill(1);
      values[199_999] = NaN;
      expectError(() => median(values), RangeError, elementError(199_999));
    });
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown, ErrorClass, string]>([
      ["the first bad element, a NaN before a string", [1, NaN, "x"], RangeError, elementError(1)],
      ["the first bad element, a string before a NaN", [1, "x", NaN], TypeError, elementError(1)],
      ["the first bad element, a hole before a NaN", [1, , NaN], TypeError, elementError(1)],
    ])("should report %s", (_label, values, type, message) => {
      expectError(() => callMedian(values), type, message);
    });
  });
});
