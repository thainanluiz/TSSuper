/**
 * The tests of the decimal reference in exactDecimal.ts. The tests of
 * sumDecimal and meanDecimal trust decimalSum and decimalMean, so these check
 * them on their own: each result is proved to be the nearest double (ties to
 * even) by comparing exact fractions with the doubles next to it.
 */
import { describe, expect, test } from "vitest";
import { DECIMAL_GENERATORS } from "./decimalGenerators";
import {
  decimalFraction,
  decimalMean,
  decimalOf,
  decimalSum,
  exactDecimalText,
  roundingProblem,
} from "./exactDecimal";
import { MAX, MIN, show } from "./statistics";

describe("the exact decimal sum and mean used as reference", () => {
  test.each<readonly [value: number, coefficient: bigint, exponent: number]>([
    [0.1, 1n, -1],
    [123, 123n, 0],
    [-2.5, -25n, -1],
    [1e21, 1n, 21],
    [1.5e-7, 15n, -8],
    [5e-324, 5n, -324],
    [MAX, 17976931348623157n, 292],
    [-0, 0n, 0],
    [1.1 * 3, 33000000000000003n, -16],
  ])("should read %o as JavaScript prints it", (value, coefficient, exponent) => {
    expect(decimalOf(value)).toEqual({ coefficient, exponent });
  });

  test.each(DECIMAL_GENERATORS)("should round every sum and mean to the nearest double, on the arrays of %s", (_name, make) => {
    const found: string[] = [];
    for (const values of make()) {
      const sum = roundingProblem(decimalFraction(values), decimalSum(values));
      const mean = roundingProblem(decimalFraction(values, values.length), decimalMean(values));
      for (const [what, problem] of [["sum", sum], ["mean", mean]] as const) {
        if (problem !== null && found.length < 10) found.push(`${what} of [${values.map(show).join(", ")}]: ${problem}`);
      }
    }
    expect(found).toEqual([]);
  });

  // A second, independent check on the sums. Node.js rounds decimal text
  // correctly; the spec only promises it up to 20 significant digits, so this
  // checks the reference, never the library
  test.each(DECIMAL_GENERATORS)("should give the sum Number() gives for the exact decimal text, on the arrays of %s", (_name, make) => {
    const found: string[] = [];
    for (const values of make()) {
      const text = Number(exactDecimalText(values));
      if (!Object.is(text === 0 ? 0 : text, decimalSum(values)) && found.length < 10) {
        found.push(`[${values.map(show).join(", ")}]: ${show(decimalSum(values))}, Number() gives ${show(text)}`);
      }
    }
    expect(found).toEqual([]);
  });

  test("should give the known values", () => {
    expect(decimalSum([0.1, 0.2])).toBe(0.3);
    expect(decimalSum([0.1, 0.2, -0.3])).toBe(0);
    expect(decimalSum([2 ** 53, 0.1, 0.9])).toBe(2 ** 53);
    expect(decimalSum([2 ** 53, 1, 1e-22])).toBe(2 ** 53 + 2);
    expect(decimalSum([MAX, 1e292])).toBe(MAX);
    expect(decimalSum([MAX, 2e292])).toBe(Infinity);
    expect(decimalSum([4.4e-323, -4e-323, -5e-324])).toBe(0);
    expect(decimalSum([])).toBe(0);
    expect(decimalMean([0.1, 0.2, 0.4])).toBe(0.23333333333333334);
    expect(decimalMean([MIN, 0])).toBe(MIN);
    expect(decimalMean([MAX, MAX, MAX])).toBe(MAX);
    expect(() => decimalMean([])).toThrow(RangeError);
    expect(() => decimalOf(NaN)).toThrow(RangeError);
  });

  // The proof itself must catch a wrong rounding
  test("should catch a result that is not the nearest double", () => {
    expect(roundingProblem(decimalFraction([0.1, 0.2]), 0.30000000000000004)).not.toBeNull();
    expect(roundingProblem(decimalFraction([2 ** 53, 1]), 2 ** 53 + 2)).not.toBeNull();
    expect(roundingProblem(decimalFraction([0.1, -0.1]), -0)).not.toBeNull();
    expect(roundingProblem(decimalFraction([MAX, 1e292]), Infinity)).not.toBeNull();
    expect(roundingProblem(decimalFraction([MAX, 2e292]), MAX)).not.toBeNull();
    expect(roundingProblem(decimalFraction([MIN]), 0)).not.toBeNull();
  });
});
