import { describe, expect, test } from "vitest";
import { expectError } from "../helpers/errors";
import { exactSum } from "../helpers/exactSum";
import { withAnyArgs } from "../helpers/props";
import { seeded } from "../helpers/seeded";
import { math } from "../helpers/subject";

const { sum } = math;
const callSum = withAnyArgs(sum);

const ARRAY_ERROR = "values must be an array";
const elementError = (index: number) => `values[${index}] must be a finite number`;

const MAX = Number.MAX_VALUE;
const MIN = Number.MIN_VALUE;
// Half the gap between MAX_VALUE and the next power of two: MAX_VALUE plus
// this is the exact middle between MAX_VALUE and 2^1024 (Infinity)
const HALF_ULP_OF_MAX = 2 ** 970;

type ErrorClass = new (message?: string) => Error;

/** A number as text, telling -0 apart from 0. */
const show = (value: number) => (Object.is(value, -0) ? "-0" : String(value));

/** The double whose 64 bits are hi and lo. */
function fromBits(hi: number, lo: number): number {
  const view = new DataView(new ArrayBuffer(8));
  view.setUint32(0, hi);
  view.setUint32(4, lo);
  return view.getFloat64(0);
}

/** The gap between a finite number (not ±MAX_VALUE) and the next one away from 0. */
function ulp(value: number): number {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, Math.abs(value));
  view.setBigUint64(0, view.getBigUint64(0) + 1n);
  return view.getFloat64(0) - Math.abs(value);
}

/** A seeded source of random choices for the generators below. */
function random(seed: number) {
  const next = seeded(seed);
  const unit = () => next() / 2 ** 32;
  const int = (low: number, high: number) => low + Math.floor(unit() * (high - low + 1));
  const sign = () => (next() % 2 === 0 ? 1 : -1);
  // A number of every magnitude from 2^low to 2^high, with a random sign
  const wide = (low: number, high: number) => sign() * (1 + unit()) * 2 ** int(low, high);
  const shuffle = <T>(items: T[]) => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = int(0, i);
      [items[i], items[j]] = [items[j] as T, items[i] as T];
    }
    return items;
  };
  return { next, unit, int, sign, wide, shuffle };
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
      const finite = () => {
        for (;;) {
          const value = fromBits(r.next(), r.next());
          if (Number.isFinite(value)) return value;
        }
      };
      return Array.from({ length: 2000 }, () => Array.from({ length: r.int(2, 12) }, finite));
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

// The arrays where sum and the exact sum disagree (at most 10), as text
function disagreements(arrays: readonly number[][]): string[] {
  const found: string[] = [];
  for (const values of arrays) {
    const expected = exactSum(values);
    const actual = sum(values);
    if (!Object.is(actual, expected) && found.length < 10) {
      found.push(`sum([${values.map(show).join(", ")}]) gives ${show(actual)}, the exact sum is ${show(expected)}`);
    }
  }
  return found;
}

describe("sum", () => {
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

  // The tests above trust exactSum, so it is checked on its own: IEEE
  // addition of two doubles is the exact sum rounded once, overflow included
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
      expectError(() => callSum([element]), TypeError, elementError(0));
      expectError(() => callSum([1, 2, element]), TypeError, elementError(2));
    });

    test.each([NaN, Infinity, -Infinity])("should throw a RangeError if an element is %o", (element) => {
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
    test.each<readonly [string, unknown, ErrorClass, string]>([
      ["the first bad element, a NaN before a string", [1, NaN, "x"], RangeError, elementError(1)],
      ["the first bad element, a string before a NaN", [1, "x", NaN], TypeError, elementError(1)],
      ["the first bad element, an Infinity before null", [Infinity, null], RangeError, elementError(0)],
      ["the first bad element, a hole before a NaN", [1, , NaN], TypeError, elementError(1)],
    ])("should report %s", (_label, values, type, message) => {
      expectError(() => callSum(values), type, message);
    });
  });
});
