/**
 * The tests of a function that sums like math.sum: the exact sum of the
 * binary values, rounded once (what Math.sumPrecise gives). Shared by sum,
 * deprecated and removed in 0.3.0, and sumBinary, which keeps its behavior,
 * so both get the same cases.
 */
import { describe, expect, test } from "vitest";
import { expectError } from "./errors";
import { exactSum } from "./exactSum";
import { random } from "./generators";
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

type Sum = (values: readonly number[]) => number;

const ARRAY_ERROR = "values must be an array";

// Half the gap between MAX_VALUE and the next power of two: MAX_VALUE plus
// this is the exact middle between MAX_VALUE and 2^1024 (Infinity)
const HALF_ULP_OF_MAX = 2 ** 970;

/** The gap between a finite number (not ±MAX_VALUE) and the next one away from 0. */
function ulp(value: number): number {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, Math.abs(value));
  view.setBigUint64(0, view.getBigUint64(0) + 1n);
  return view.getFloat64(0) - Math.abs(value);
}

// The arrays of each generator, 2,000 per generator, the same on every run
const GENERATORS: ReadonlyArray<readonly [name: string, make: (seed: number) => number[][]]> = [
  [
    "decimals such as 1234.56",
    (seed) => {
      const r = random(seed);
      return Array.from({ length: 2000 }, () =>
        Array.from({ length: r.int(2, 20) }, () => (r.sign() * (r.next() % 100_000_000)) / 100)
      );
    },
  ],
  [
    "random bits (every finite double)",
    (seed) => {
      const r = random(seed);
      return Array.from({ length: 2000 }, () => Array.from({ length: r.int(2, 12) }, r.finite));
    },
  ],
  [
    "cancellation (a, b, ..., -a, -b, ... and a small rest)",
    (seed) => {
      const r = random(seed);
      return Array.from({ length: 2000 }, () => {
        const values = Array.from({ length: r.int(2, 15) }, () => r.wide(-40, 40));
        return r.shuffle([...values, ...values.map((value) => -value), r.wide(-60, 0)]);
      });
    },
  ],
  [
    "near the overflow (where a running sum would overflow)",
    (seed) => {
      const r = random(seed);
      return Array.from({ length: 2000 }, () =>
        Array.from({ length: r.int(2, 8) }, () => r.sign() * MAX * (0.5 + r.unit() / 2))
      );
    },
  ],
  [
    "a tie in the middle of an ulp, broken or not by a tiny rest",
    (seed) => {
      const r = random(seed);
      return Array.from({ length: 2000 }, () => {
        const value = r.wide(-20, 60);
        const half = (r.sign() * ulp(value)) / 2;
        const tail = r.int(0, 2) === 0 ? [] : [r.sign() * Math.abs(half) * 2 ** -r.int(1, 40)];
        return r.shuffle([value, half, ...tail]);
      });
    },
  ],
  [
    "the edge of MAX_VALUE",
    (seed) => {
      const r = random(seed);
      const pool = [
        MAX, -MAX, MAX / 2, -MAX / 2, HALF_ULP_OF_MAX, -HALF_ULP_OF_MAX,
        HALF_ULP_OF_MAX / 2, -HALF_ULP_OF_MAX / 2, 2 * HALF_ULP_OF_MAX, -2 * HALF_ULP_OF_MAX,
        MIN, -MIN, 1, -1,
      ];
      return Array.from({ length: 2000 }, () =>
        Array.from({ length: r.int(2, 6) }, () => pool[r.int(0, pool.length - 1)] as number)
      );
    },
  ],
];

// An extra check of the validation order for sum
const SUM_VALIDATION_ORDER = [
  ...VALIDATION_ORDER,
  ["the first bad element, an Infinity before null", [Infinity, null], RangeError, elementError(0)],
] as const;

/** The tests of `name`, the function that `get` returns. */
export function describeSum(name: string, get: () => Sum | undefined): void {
  const sum = subject(name, get);
  const callSum = withAnyArgs(sum);

  // The arrays where the function and the exact sum disagree (at most 10)
  function disagreements(arrays: readonly number[][]): string[] {
    const found: string[] = [];
    for (const values of arrays) {
      const expected = exactSum(values);
      const actual = sum(values);
      if (!Object.is(actual, expected) && found.length < 10) {
        found.push(`${name}([${values.map(show).join(", ")}]) gives ${show(actual)}, the exact sum is ${show(expected)}`);
      }
    }
    return found;
  }

  describe(name, () => {
    describe("result", () => {
      test.each<readonly [values: number[], expected: number]>([
        [[], 0],
        [[5], 5],
        [[1, 2, 3], 6],
        [[2.5, -1], 1.5],
        [[-4, -5], -9],
        [[MAX], MAX],
        [[MIN, MIN], 2 * MIN],
        [[Number.MAX_SAFE_INTEGER, 1], 2 ** 53],
      ])("should sum %o to %o", (values, expected) => {
        expect(sum(values)).toBe(expected);
      });

      // The exact sum of the doubles, rounded once: what Math.sumPrecise gives
      test.each<readonly [label: string, values: number[], expected: number]>([
        ["0.1 + 0.2 + 0.3", [0.1, 0.2, 0.3], 0.6],
        ["ten times 0.1", Array<number>(10).fill(0.1), 1],
        ["1e16 + 1 - 1e16", [1e16, 1, -1e16], 1],
        ["1 + 1e100 + 1 - 1e100", [1, 1e100, 1, -1e100], 2],
        ["MAX + MAX - MAX", [MAX, MAX, -MAX], MAX],
        ["1e308 + 1e308 - 1e308", [1e308, 1e308, -1e308], 1e308],
        ["MAX + MAX - MAX - MAX", [MAX, MAX, -MAX, -MAX], 0],
        ["0.1 + 0.2 (the doubles add up to more than 0.3)", [0.1, 0.2], 0.30000000000000004],
        ["2^53 + 1, a tie that goes to the even neighbor", [2 ** 53, 1], 2 ** 53],
        ["2^53 + 1 + 2^-40, just past the tie", [2 ** 53, 1, 2 ** -40], 2 ** 53 + 2],
        ["2^53 + 3, a tie that goes up to the even neighbor", [2 ** 53, 3], 2 ** 53 + 4],
      ])("should give the exact sum, rounded once: %s", (_label, values, expected) => {
        expect(sum(values)).toBe(expected);
      });

      // Like Math.sumPrecise: an exact sum at or past MAX_VALUE + 2^970 (the
      // middle between MAX_VALUE and 2^1024) rounds to Infinity
      test.each<readonly [label: string, values: number[], expected: number]>([
        ["MAX + MAX", [MAX, MAX], Infinity],
        ["-MAX - MAX", [-MAX, -MAX], -Infinity],
        ["MAX + 2^970, exactly the middle", [MAX, HALF_ULP_OF_MAX], Infinity],
        ["-MAX - 2^970", [-MAX, -HALF_ULP_OF_MAX], -Infinity],
        ["MAX + 2^970 - MIN_VALUE, just below the middle", [MAX, HALF_ULP_OF_MAX, -MIN], MAX],
        ["MAX + 2^969", [MAX, HALF_ULP_OF_MAX / 2], MAX],
      ])("should round past MAX_VALUE as the exact sum does: %s", (_label, values, expected) => {
        expect(sum(values)).toBe(expected);
      });

      // toBe uses Object.is, so -0 would not match 0
      test.each<readonly [values: number[]]>([
        [[-0]],
        [[-0, -0]],
        [[-0, 0]],
        [[1, -1]],
        [[-1e-300, 1e-300]],
        [[-MIN, MIN]],
      ])("should never return -0: %o", (values) => {
        expect(sum(values)).toBe(0);
      });

      test("should not change the array", () => {
        const values = [3, 1, 2];
        expect(sum(Object.freeze(values))).toBe(6);
        expect(values).toEqual([3, 1, 2]);
      });

      // A spread or apply of this many values overflows the call stack
      test("should add 200,000 values", () => {
        expect(sum(Array.from({ length: 200_000 }, (_, i) => i))).toBe(19_999_900_000);
        const tenths = Array<number>(200_000).fill(0.1);
        expect(sum(tenths)).toBe(exactSum(tenths));
      });
    });

    describe("same result as the exact sum", () => {
      test.each(GENERATORS)("should agree on 2,000 seeded arrays of %s", (_name, make) => {
        expect(disagreements(make(20261130))).toEqual([]);
      });
    });

    describe("values", () => {
      test.each(NOT_ARRAYS)("should throw a TypeError if values is %s", (_label, values) => {
        expectError(() => callSum(values), TypeError, ARRAY_ERROR);
      });

      test("should throw a TypeError if called without values", () => {
        expectError(() => callSum(), TypeError, ARRAY_ERROR);
      });

      // An iterable would be read before any error, which would use up a
      // generator; so it is refused before anything is read
      test("should refuse a generator without reading it", () => {
        let read = 0;
        function* numbers() {
          read++;
          yield 1;
        }
        expectError(() => callSum(numbers()), TypeError, ARRAY_ERROR);
        expect(read).toBe(0);
      });

      test("should accept a subclass of Array and an array with extra properties", () => {
        class Values extends Array<number> {}
        expect(sum(Values.from([1, 2, 3]))).toBe(6);
        expect(sum(Object.assign([4, 5], { note: "x" }))).toBe(9);
      });
    });

    describe("elements", () => {
      test.each(NOT_NUMBERS)("should throw a TypeError if an element is %s", (_label, element) => {
        expectError(() => callSum([element]), TypeError, elementError(0));
        expectError(() => callSum([1, 2, element]), TypeError, elementError(2));
      });

      test.each(NOT_FINITE)("should throw a RangeError if an element is %o", (element) => {
        expectError(() => callSum([element]), RangeError, elementError(0));
        expectError(() => callSum([1, element, 3]), RangeError, elementError(1));
      });

      test("should throw a TypeError for a hole of a sparse array", () => {
        expectError(() => callSum([1, , 3]), TypeError, elementError(1));
        expectError(() => callSum(new Array(3)), TypeError, elementError(0));
      });

      test("should name the last index of a long array", () => {
        const values = Array<number>(200_000).fill(1);
        values[199_999] = NaN;
        expectError(() => sum(values), RangeError, elementError(199_999));
      });

      // Not Infinity: the whole array is checked, even when the values before
      // the bad one already overflow
      test("should check every element, even after an overflow", () => {
        expectError(() => sum([MAX, MAX, NaN]), RangeError, elementError(2));
      });
    });

    describe("validation order", () => {
      test.each(SUM_VALIDATION_ORDER)("should report %s", (_label, values, type, message) => {
        expectError(() => callSum(values), type, message);
      });
    });
  });
}
