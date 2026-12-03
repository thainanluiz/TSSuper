import { describe, expect, test } from "vitest";
import { DECIMAL_GENERATORS } from "../helpers/decimalGenerators";
import { describeMedian, referenceMedian } from "../helpers/medianSuite";
import { MAX, MIN, show, subject } from "../helpers/statistics";
import { math } from "../helpers/subject";

// Every case of median and medianBinary, with the midpoint of an even count
// by the decimal values, as JavaScript prints them
describeMedian("medianDecimal", () => math.medianDecimal, "decimal");

const medianDecimal = subject("medianDecimal", () => math.medianDecimal);

describe("medianDecimal, by the decimal values", () => {
  test.each<readonly [label: string, values: number[], expected: number]>([
    ["0.1 and 0.2", [0.2, 0.1], 0.15],
    ["19.99 and 5.01", [19.99, 5.01], 12.5],
    ["1.1 and 2.2", [2.2, 1.1], 1.65],
    ["0.1 and 0.7", [0.7, 0.1], 0.4],
    ["0.2 and 10.1", [10.1, 0.2], 5.15],
    ["MAX_VALUE and 1e292", [MAX, 1e292], 8.988465674311579e307],
    // 5e-324 is a little above its binary value, so half of it is past the
    // middle of the step and rounds up
    ["0 and MIN_VALUE", [MIN, 0], MIN],
    ["-MIN_VALUE and 0", [0, -MIN], -MIN],
    ["2^53 and 2^53 + 2, a tie that goes to the even neighbor", [2 ** 53 + 2, 2 ** 53], 2 ** 53],
    ["two equal middle values give that value", [3, 0.1, 0.1, -3], 0.1],
  ])("should give the exact decimal midpoint of an even count, rounded once: %s", (_label, values, expected) => {
    expect(medianDecimal(values)).toBe(expected);
  });

  // The middle value as it is, even a computed one with its error
  test.each<readonly [label: string, values: number[], expected: number]>([
    ["the middle of 0.3, 0.1 and 0.2", [0.3, 0.1, 0.2], 0.2],
    ["1.1 * 3, which prints as 3.3000000000000003", [10, 1.1 * 3, 0], 3.3000000000000003],
    ["0.1 + 0.2, which prints as 0.30000000000000004", [1, 0, 0.1 + 0.2], 0.30000000000000004],
    ["MIN_VALUE", [MIN, 0, 1], MIN],
  ])("should give the middle value itself for an odd count: %s", (_label, values, expected) => {
    expect(medianDecimal(values)).toBe(expected);
  });

  test.each(DECIMAL_GENERATORS)("should agree with the reference on 2,000 seeded arrays of %s", (_name, make) => {
    const found: string[] = [];
    for (const values of make()) {
      const expected = referenceMedian(values, "decimal");
      const actual = medianDecimal(values);
      if (!Object.is(actual, expected) && found.length < 10) {
        found.push(`medianDecimal([${values.map(show).join(", ")}]) gives ${show(actual)}, expected ${show(expected)}`);
      }
    }
    expect(found).toEqual([]);
  });

  // The two definitions differ here; a mix-up between them fails
  test.each<readonly [values: number[], decimal: number, binary: number]>([
    [[0.1, 0.2], 0.15, 0.15000000000000002],
    [[1.1, 2.2], 1.65, 1.6500000000000001],
    [[0, MIN], MIN, 0],
    [[MAX, 1e292], 8.988465674311579e307, 8.98846567431158e307],
  ])("%o: %o, where medianBinary gives %o", (values, decimal, binary) => {
    expect(medianDecimal(values)).toBe(decimal);
    expect(math.medianBinary(values)).toBe(binary);
  });
});
