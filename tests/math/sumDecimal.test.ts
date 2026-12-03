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
import { decimalSum } from "../helpers/exactDecimal";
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

const sumDecimal = subject("sumDecimal", () => math.sumDecimal);
const callSum = withAnyArgs(sumDecimal);

const ARRAY_ERROR = "values must be an array";

describe("sumDecimal", () => {
  describe("result", () => {
    test.each<readonly [values: number[], expected: number]>([
      [[], 0],
      [[5], 5],
      [[1, 2, 3], 6],
      [[2.5, -1], 1.5],
      [[-4, -5], -9],
      [[MAX], MAX],
      [[-MAX], -MAX],
      [[Number.MAX_SAFE_INTEGER, 1], 2 ** 53],
    ])("should sum %o to %o", (values, expected) => {
      expect(sumDecimal(values)).toBe(expected);
    });

    // Each number by its decimal value, as JavaScript prints it
    test.each<readonly [label: string, values: number[], expected: number]>([
      ["0.1 + 0.2", [0.1, 0.2], 0.3],
      ["0.1 + 0.7", [0.1, 0.7], 0.8],
      ["1.1 + 2.2", [1.1, 2.2], 3.3],
      ["0.3 + 0.6", [0.3, 0.6], 0.9],
      ["10.1 + 0.2", [10.1, 0.2], 10.3],
      ["19.99 + 5.01 + 0.1", [19.99, 5.01, 0.1], 25.1],
      ["0.1 + 0.2 + 0.4", [0.1, 0.2, 0.4], 0.7],
      ["0.1 + 0.2 + 0.3", [0.1, 0.2, 0.3], 0.6],
      ["ten times 0.1", Array<number>(10).fill(0.1), 1],
      ["0.1 + 0.2 - 0.3, exactly zero", [0.1, 0.2, -0.3], 0],
    ])("should add the decimal values, rounded once: %s", (_label, values, expected) => {
      expect(sumDecimal(values)).toBe(expected);
    });

    // A computed value counts as it prints, with its error
    test.each<readonly [label: string, values: number[], expected: number]>([
      ["1.1 * 3, which prints as 3.3000000000000003", [1.1 * 3], 3.3000000000000003],
      ["1.1 * 3 + 0.1", [1.1 * 3, 0.1], 3.4000000000000004],
      ["0.1 + 0.2 added before, which prints as 0.30000000000000004", [0.1 + 0.2], 0.30000000000000004],
    ])("should take a computed value as it prints: %s", (_label, values, expected) => {
      expect(sumDecimal(values)).toBe(expected);
    });

    // The exact decimal sum is rounded once, ties to even, even past the 20th
    // digit (where an engine's Number(text) may round otherwise)
    test.each<readonly [label: string, values: number[], expected: number]>([
      ["2^53 + 1, a tie that goes to the even neighbor", [2 ** 53, 1], 2 ** 53],
      ["2^53 + 3, a tie that goes up to the even neighbor", [2 ** 53, 3], 2 ** 53 + 4],
      ["2^53 + 0.1 + 0.9, a decimal tie (the binary values go past it)", [2 ** 53, 0.1, 0.9], 2 ** 53],
      ["2^53 + 1 + 1e-22, just past the tie, beyond 20 digits", [2 ** 53, 1, 1e-22], 2 ** 53 + 2],
      ["2^51 + 0.1 + 0.15, a tie at a step of 0.5", [2 ** 51, 0.1, 0.15], 2 ** 51],
    ])("should round the exact decimal sum once: %s", (_label, values, expected) => {
      expect(sumDecimal(values)).toBe(expected);
    });

    test.each<readonly [label: string, values: number[], expected: number]>([
      ["1e308 + 5e-324", [1e308, 5e-324], 1e308],
      ["1e21 + 1", [1e21, 1], 1e21],
      ["1e-7 + 2e-7", [1e-7, 2e-7], 3e-7],
      ["5e-324 + 5e-324", [MIN, MIN], 1e-323],
      ["1e308 + 1e308 - 1e308", [1e308, 1e308, -1e308], 1e308],
    ])("should keep every scale: %s", (_label, values, expected) => {
      expect(sumDecimal(values)).toBe(expected);
    });

    // Each end counts: the rest cancels, so rounding can't hide a lost one.
    // The reference agrees with each expected value
    test.each(BOTH_ENDS)("should keep both ends of the scale: %s", (_label, values, expected) => {
      expect(sumDecimal(values)).toBe(expected);
      expect(decimalSum(values)).toBe(expected);
    });

    // The sum of one exponent past MAX_SAFE_INTEGER, and back below it or to
    // zero
    test.each(PAST_SAFE)("should add past the safe integers: %s", (_label, values, expected) => {
      expect(sumDecimal(values)).toBe(expected);
      expect(decimalSum(values)).toBe(expected);
    });

    // ±Infinity at or past 2^1024 - 2^970 (the middle between MAX_VALUE and
    // 2^1024), as for sumBinary. MAX_VALUE prints as 1.7976931348623157e308,
    // a little below its binary value, so the limit comes a little later
    test.each<readonly [label: string, values: number[], expected: number]>([
      ["MAX + MAX", [MAX, MAX], Infinity],
      ["-MAX - MAX", [-MAX, -MAX], -Infinity],
      ["MAX + 1e292, below the limit in decimal", [MAX, 1e292], MAX],
      ["-MAX - 1e292", [-MAX, -1e292], -MAX],
      ["MAX + 2e292, past the limit", [MAX, 2e292], Infinity],
    ])("should round past MAX_VALUE as the exact decimal sum does: %s", (_label, values, expected) => {
      expect(sumDecimal(values)).toBe(expected);
    });

    // toBe uses Object.is, so -0 would not match 0. String(-0) is "0", and
    // the last one has an exact sum of -1e-324, which rounds to zero
    test.each<readonly [values: number[]]>([
      [[-0]],
      [[-0, -0]],
      [[-0, 0]],
      [[1, -1]],
      [[0.1, -0.1]],
      [[-MIN, MIN]],
      [[4.4e-323, -4e-323, -5e-324]],
    ])("should never return -0: %o", (values) => {
      expect(sumDecimal(values)).toBe(0);
    });

    test("should not change the array", () => {
      const values = [0.1, 0.2, 0.3];
      expect(sumDecimal(Object.freeze(values))).toBe(0.6);
      expect(values).toEqual([0.1, 0.2, 0.3]);
    });

    // A spread or apply of this many values overflows the call stack
    test("should add 200,000 values", () => {
      expect(sumDecimal(Array.from({ length: 200_000 }, (_, i) => i))).toBe(19_999_900_000);
      expect(sumDecimal(Array<number>(200_000).fill(0.1))).toBe(20_000);
      const scales = Array.from({ length: 200_000 }, (_, i) => Number(`${(i % 9) + 1}e${(i % 631) - 323}`));
      expect(sumDecimal(scales)).toBe(decimalSum(scales));
    });
  });

  describe("same result as the exact decimal sum", () => {
    test.each(DECIMAL_GENERATORS)("should agree on 2,000 seeded arrays of %s", (_name, make) => {
      const found: string[] = [];
      for (const values of make()) {
        const expected = decimalSum(values);
        const actual = sumDecimal(values);
        if (!Object.is(actual, expected) && found.length < 10) {
          found.push(`sumDecimal([${values.map(show).join(", ")}]) gives ${show(actual)}, the exact decimal sum is ${show(expected)}`);
        }
      }
      expect(found).toEqual([]);
    });

    // Every exponent, alone and with the rest cancelled at either end of the
    // scale, at another exponent or at its own (helpers/decimalExponents.ts)
    test("should agree at every exponent, from 5e-324 to 1e308", () => {
      const found: string[] = [];
      for (const { values } of exponentArrays()) {
        const expected = decimalSum(values);
        const actual = sumDecimal(values);
        if (!Object.is(actual, expected) && found.length < 10) {
          found.push(`sumDecimal([${values.map(show).join(", ")}]) gives ${show(actual)}, the exact decimal sum is ${show(expected)}`);
        }
      }
      expect(found).toEqual([]);
    });
  });

  // A call works on the exponents its values use, not on all 633 a double
  // prints with. Counted as calls to BigInt, which turn each partial sum into
  // a bigint, not timed
  describe("cost", () => {
    test.each<readonly [label: string, values: readonly number[]]>([
      ["no values", []],
      ["1", [1]],
      ["0.1", [0.1]],
      ["100 prices", PRICES],
      ["5e-324 and 1e308, both ends of the scale", [MIN, 1e308]],
    ])(`should convert at most ${FEW_CONVERSIONS} sums to BigInt for a few exponents: %s`, (_label, values) => {
      expect(bigintConversions(() => sumDecimal(values))).toBeLessThanOrEqual(FEW_CONVERSIONS);
    });
  });

  // The two definitions differ here; a mix-up between them fails
  describe("where it differs from sumBinary", () => {
    test.each<readonly [values: number[], decimal: number, binary: number]>([
      [[0.1, 0.2], 0.3, 0.30000000000000004],
      [[19.99, 5.01, 0.1], 25.1, 25.099999999999998],
      [[0.1, 0.2, -0.3], 0, 2.7755575615628914e-17],
      [[2 ** 53, 0.1, 0.9], 2 ** 53, 2 ** 53 + 2],
      [[MAX, 1e292], MAX, Infinity],
    ])("%o: %o, where sumBinary gives %o", (values, decimal, binary) => {
      expect(sumDecimal(values)).toBe(decimal);
      expect(math.sumBinary(values)).toBe(binary);
    });
  });

  describe("values", () => {
    test.each(NOT_ARRAYS)("should throw a TypeError if values is %s", (_label, values) => {
      expectError(() => callSum(values), TypeError, ARRAY_ERROR);
    });

    test("should throw a TypeError if called without values", () => {
      expectError(() => callSum(), TypeError, ARRAY_ERROR);
    });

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
      expect(sumDecimal(Values.from([0.1, 0.2]))).toBe(0.3);
      expect(sumDecimal(Object.assign([4, 5], { note: "x" }))).toBe(9);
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
      const values = Array<number>(200_000).fill(0.1);
      values[199_999] = NaN;
      expectError(() => sumDecimal(values), RangeError, elementError(199_999));
    });

    test("should check every element, even after an overflow", () => {
      expectError(() => sumDecimal([MAX, MAX, NaN]), RangeError, elementError(2));
    });
  });

  describe("validation order", () => {
    test.each(VALIDATION_ORDER)("should report %s", (_label, values, type, message) => {
      expectError(() => callSum(values), type, message);
    });
  });
});
