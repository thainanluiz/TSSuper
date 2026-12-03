/**
 * The tests of a function that averages like math.mean: the exact mean of the
 * binary values, rounded once. Shared by mean, deprecated and removed in
 * 0.3.0, and meanBinary, which keeps its behavior, so both get the same cases.
 */
import { describe, expect, test } from "vitest";
import { expectError } from "./errors";
import { exactMean } from "./exactSum";
import { arrays } from "./generators";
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

type Mean = (values: readonly number[]) => number;

const ARRAY_ERROR = "values must be a non-empty array";
const SEED = 20261130;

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

/** The tests of `name`, the function that `get` returns. */
export function describeMean(name: string, get: () => Mean | undefined): void {
  const mean = subject(name, get);
  const callMean = withAnyArgs(mean);

  // The arrays where the function and the exact mean differ (at most 10)
  function disagreements(values: readonly number[][]): string[] {
    const found: string[] = [];
    for (const array of values) {
      const expected = exactMean(array);
      const actual = mean(array);
      if (!Object.is(actual, expected) && found.length < 10) {
        found.push(
          `${name} of ${array.length} values [${array.slice(0, 4).map(show).join(", ")}${array.length > 4 ? ", ..." : ""}] ` +
            `gives ${show(actual)}, the exact mean is ${show(expected)}`
        );
      }
    }
    return found;
  }

  describe(name, () => {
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

    describe("values", () => {
      test.each(NOT_ARRAYS)("should throw a TypeError if values is %s", (_label, values) => {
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
      test.each(NOT_NUMBERS)("should throw a TypeError if an element is %s", (_label, element) => {
        expectError(() => callMean([element]), TypeError, elementError(0));
        expectError(() => callMean([1, 2, element]), TypeError, elementError(2));
      });

      test.each(NOT_FINITE)("should throw a RangeError if an element is %o", (element) => {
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
      test.each(VALIDATION_ORDER)("should report %s", (_label, values, type, message) => {
        expectError(() => callMean(values), type, message);
      });
    });
  });
}
