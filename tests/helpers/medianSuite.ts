/**
 * The tests of a function that takes the median: the middle value of a sorted
 * copy, or, for an even count, the exact midpoint of the two middle values,
 * rounded once. The midpoint is by the binary values (median, deprecated and
 * removed in 0.3.0, and medianBinary, which keeps its behavior) or by the
 * decimal values, as JavaScript prints them (medianDecimal). Every case is
 * the same for both, but for the two where the midpoints differ.
 */
import { describe, expect, test } from "vitest";
import { expectError } from "./errors";
import { decimalMean } from "./exactDecimal";
import { exactMean } from "./exactSum";
import { arrays, random } from "./generators";
import { withAnyArgs } from "./props";
import {
  MAX,
  MIN,
  NOT_ARRAYS,
  NOT_FINITE,
  NOT_NUMBERS,
  VALIDATION_ORDER,
  elementError,
  show,
  subject,
} from "./statistics";

type Median = (values: readonly number[]) => number;

/** Which values the midpoint of an even count uses. */
export type Midpoint = "binary" | "decimal";

const ARRAY_ERROR = "values must be a non-empty array";
const SEED = 20261130;

/**
 * Reference median: the middle value of a sorted copy, or the exact mean of
 * the two middle values (binary or decimal) rounded once. Never -0.
 */
export function referenceMedian(values: readonly number[], midpoint: Midpoint): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const pair = [sorted[middle - 1] as number, sorted[middle] as number];
  const result =
    sorted.length % 2 === 1
      ? (sorted[middle] as number)
      : midpoint === "binary"
        ? exactMean(pair)
        : decimalMean(pair);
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

/** The tests of `name`, the function that `get` returns, with its midpoint. */
export function describeMedian(name: string, get: () => Median | undefined, midpoint: Midpoint = "binary"): void {
  const median = subject(name, get);
  const callMedian = withAnyArgs(median);

  describe(name, () => {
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
        // The binary values of 0.1 and 0.2 add up to a little more than 0.3
        ["0.1 and 0.2", [0.2, 0.1], midpoint === "binary" ? 0.15000000000000002 : 0.15],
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
        [[-0.1, 0.1]],
        // In binary, the exact midpoint is -MIN_VALUE / 2, a tie that rounds to
        // zero. In decimal, -5e-324 is a little more than -MIN_VALUE, and the
        // midpoint rounds to -MIN_VALUE
        ...(midpoint === "binary" ? ([[[-MIN, 0]]] as Array<readonly [values: number[]]>) : []),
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
          const expected = referenceMedian(values, midpoint);
          const actual = median(values);
          if (!Object.is(actual, expected) && found.length < 10) {
            found.push(`${name}([${values.map(show).join(", ")}]) gives ${show(actual)}, expected ${show(expected)}`);
          }
        }
        expect(found).toEqual([]);
      });
    });

    describe("values", () => {
      test.each(NOT_ARRAYS)("should throw a TypeError if values is %s", (_label, values) => {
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

    // A copy into a Float64Array would turn "1" into 1 and null into 0 without
    // a word, so the elements are checked before the copy
    describe("elements", () => {
      test.each(NOT_NUMBERS)("should throw a TypeError if an element is %s", (_label, element) => {
        expectError(() => callMedian([element]), TypeError, elementError(0));
        expectError(() => callMedian([1, 2, element]), TypeError, elementError(2));
      });

      test.each(NOT_FINITE)("should throw a RangeError if an element is %o", (element) => {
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
      test.each(VALIDATION_ORDER)("should report %s", (_label, values, type, message) => {
        expectError(() => callMedian(values), type, message);
      });
    });
  });
}
