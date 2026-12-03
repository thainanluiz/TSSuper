import { describe, expect, test } from "vitest";
import {
  BOTH_ENDS,
  FEW_CONVERSIONS,
  PAST_SAFE,
  PRICES,
  bigintConversions,
  exponentArrays,
} from "../helpers/decimalExponents";
import { DECIMAL_GENERATORS } from "../helpers/decimalGenerators";
import { expectError } from "../helpers/errors";
import { decimalMean } from "../helpers/exactDecimal";
import { withAnyArgs } from "../helpers/props";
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
} from "../helpers/statistics";
import { math } from "../helpers/subject";

const meanDecimal = subject("meanDecimal", () => math.meanDecimal);
const callMean = withAnyArgs(meanDecimal);

const ARRAY_ERROR = "values must be a non-empty array";

describe("meanDecimal", () => {
  describe("result", () => {
    test.each<readonly [values: number[], expected: number]>([
      [[5], 5],
      [[1, 2], 1.5],
      [[1, 2, 3, 4], 2.5],
      [[2, 4, 9], 5],
      [[-1, -2], -1.5],
      [[-MAX], -MAX],
    ])("should give the mean of %o: %o", (values, expected) => {
      expect(meanDecimal(values)).toBe(expected);
    });

    // The exact mean of the decimal values, rounded once: a fraction that may
    // not end in decimal, such as 0.7 / 3
    test.each<readonly [label: string, values: number[], expected: number]>([
      ["0.1 and 0.2", [0.1, 0.2], 0.15],
      ["0.1 and 0.7", [0.1, 0.7], 0.4],
      ["1.1 and 2.2", [1.1, 2.2], 1.65],
      ["0.3 and 0.6", [0.3, 0.6], 0.45],
      ["10.1 and 0.2", [10.1, 0.2], 5.15],
      ["19.99, 5.01 and 0.1", [19.99, 5.01, 0.1], 8.366666666666667],
      ["0.1, 0.2 and 0.4, whose mean doesn't end in decimal", [0.1, 0.2, 0.4], 0.23333333333333334],
      ["0.1, 0.2 and -0.3, exactly zero", [0.1, 0.2, -0.3], 0],
      ["ten times 0.1", Array<number>(10).fill(0.1), 0.1],
      ["2^53 and 2^53 + 2, a tie that goes to the even neighbor", [2 ** 53, 2 ** 53 + 2], 2 ** 53],
    ])("should give the exact mean of the decimal values, rounded once: %s", (_label, values, expected) => {
      expect(meanDecimal(values)).toBe(expected);
    });

    // A computed value counts as it prints, with its error
    test.each<readonly [label: string, values: number[], expected: number]>([
      ["1.1 * 3, which prints as 3.3000000000000003", [1.1 * 3], 3.3000000000000003],
      ["1.1 * 3 and 0.1", [1.1 * 3, 0.1], 1.7000000000000002],
    ])("should take a computed value as it prints: %s", (_label, values, expected) => {
      expect(meanDecimal(values)).toBe(expected);
    });

    // The mean of finite numbers is finite, even when their sum overflows
    test.each<readonly [label: string, values: number[], expected: number]>([
      ["MAX and MAX", [MAX, MAX], MAX],
      ["MAX three times", [MAX, MAX, MAX], MAX],
      ["MAX five times", Array<number>(5).fill(MAX), MAX],
      ["-MAX and -MAX", [-MAX, -MAX], -MAX],
      ["MAX and 1e292", [MAX, 1e292], 8.988465674311579e307],
      ["MIN_VALUE and MIN_VALUE", [MIN, MIN], MIN],
      // 5e-324 is a little above its binary value, so the decimal mean,
      // 2.5e-324, is past the middle of the step and rounds up
      ["MIN_VALUE and 0", [MIN, 0], MIN],
      ["-MIN_VALUE and 0", [-MIN, 0], -MIN],
      // The top of the scale cancels, and 1e-323 / 4 rounds up as above
      ["MIN_VALUE twice, 1e308 and -1e308", [MIN, MIN, 1e308, -1e308], MIN],
    ])("should stay finite and exact at the extremes: %s", (_label, values, expected) => {
      expect(meanDecimal(values)).toBe(expected);
    });

    // Both ends of the scale in one sum, where each one counts, and the sum
    // of one exponent past MAX_SAFE_INTEGER and back
    test.each([...BOTH_ENDS, ...PAST_SAFE])("should give the exact decimal mean: %s", (_label, values) => {
      expect(meanDecimal(values)).toBe(decimalMean(values));
    });

    test("should give each value itself when they are all equal", () => {
      for (const value of [0.1, 1 / 3, MAX, -MAX, MIN, 1e-300, 1.1 * 3]) {
        expect(meanDecimal(Array<number>(7).fill(value))).toBe(value);
      }
    });

    // toBe uses Object.is, so -0 would not match 0
    test.each<readonly [values: number[]]>([
      [[-0]],
      [[-0, -0]],
      [[-0, 0]],
      [[-1, 1]],
      [[0.1, -0.1]],
      [[-MIN, MIN]],
      [[4.4e-323, -4e-323, -5e-324]],
    ])("should never return -0: %o", (values) => {
      expect(meanDecimal(values)).toBe(0);
    });

    test("should not change the array", () => {
      const values = [0.1, 0.2];
      expect(meanDecimal(Object.freeze(values))).toBe(0.15);
      expect(values).toEqual([0.1, 0.2]);
    });

    // A spread or apply of this many values overflows the call stack
    test("should take 200,000 values", () => {
      expect(meanDecimal(Array.from({ length: 200_000 }, (_, i) => i))).toBe(99_999.5);
      expect(meanDecimal(Array<number>(200_000).fill(0.1))).toBe(0.1);
      const scales = Array.from({ length: 200_000 }, (_, i) => Number(`${(i % 9) + 1}e${(i % 631) - 323}`));
      expect(meanDecimal(scales)).toBe(decimalMean(scales));
    });
  });

  describe("same result as the exact decimal mean", () => {
    test.each(DECIMAL_GENERATORS)("should agree on 2,000 seeded arrays of %s", (_name, make) => {
      const found: string[] = [];
      for (const values of make()) {
        const expected = decimalMean(values);
        const actual = meanDecimal(values);
        if (!Object.is(actual, expected) && found.length < 10) {
          found.push(`meanDecimal([${values.map(show).join(", ")}]) gives ${show(actual)}, the exact decimal mean is ${show(expected)}`);
        }
      }
      expect(found).toEqual([]);
    });

    // Every exponent, alone and with the rest cancelled at either end of the
    // scale, at another exponent or at its own (helpers/decimalExponents.ts)
    test("should agree at every exponent, from 5e-324 to 1e308", () => {
      const found: string[] = [];
      for (const { values } of exponentArrays()) {
        const expected = decimalMean(values);
        const actual = meanDecimal(values);
        if (!Object.is(actual, expected) && found.length < 10) {
          found.push(`meanDecimal([${values.map(show).join(", ")}]) gives ${show(actual)}, the exact decimal mean is ${show(expected)}`);
        }
      }
      expect(found).toEqual([]);
    });
  });

  // A call works on the exponents its values use, not on all 633 a double
  // prints with. Counted as calls to BigInt, not timed
  describe("cost", () => {
    test.each<readonly [label: string, values: readonly number[]]>([
      ["1", [1]],
      ["0.1 and 0.2", [0.1, 0.2]],
      ["100 prices", PRICES],
      ["5e-324 and 1e308, both ends of the scale", [MIN, 1e308]],
    ])(`should convert at most ${FEW_CONVERSIONS} sums to BigInt for a few exponents: %s`, (_label, values) => {
      expect(bigintConversions(() => meanDecimal(values))).toBeLessThanOrEqual(FEW_CONVERSIONS);
    });
  });

  // The two definitions differ here; a mix-up between them fails
  describe("where it differs from meanBinary", () => {
    test.each<readonly [values: number[], decimal: number, binary: number]>([
      [[0.1, 0.2], 0.15, 0.15000000000000002],
      [[19.99, 5.01, 0.1], 8.366666666666667, 8.366666666666665],
      [[0.1, 0.2, -0.3], 0, 9.25185853854297e-18],
      [[MIN, 0], MIN, 0],
      [[MAX, 1e292], 8.988465674311579e307, 8.98846567431158e307],
    ])("%o: %o, where meanBinary gives %o", (values, decimal, binary) => {
      expect(meanDecimal(values)).toBe(decimal);
      expect(math.meanBinary(values)).toBe(binary);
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
      expectError(() => meanDecimal([]), RangeError, ARRAY_ERROR);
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
      expect(meanDecimal(Values.from([0.1, 0.2]))).toBe(0.15);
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
      const values = Array<number>(200_000).fill(0.1);
      values[199_999] = Infinity;
      expectError(() => meanDecimal(values), RangeError, elementError(199_999));
    });
  });

  describe("validation order", () => {
    test.each(VALIDATION_ORDER)("should report %s", (_label, values, type, message) => {
      expectError(() => callMean(values), type, message);
    });
  });
});
