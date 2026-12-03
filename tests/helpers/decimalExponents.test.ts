/**
 * The tests of the input in decimalExponents.ts: it reaches every exponent,
 * and the exact sum it promises for each array is the one the reference
 * (exactDecimal.ts) gives, so the tests of the functions can trust both.
 */
import { describe, expect, test } from "vitest";
import {
  BIG,
  BOTH_ENDS,
  PAST_SAFE,
  VALUES,
  bigintConversions,
  exponentArrays,
  exponentPairs,
} from "./decimalExponents";
import { decimalOf, decimalSum } from "./exactDecimal";
import { show } from "./statistics";

describe("the input for the exponents of the decimal sum", () => {
  test("should put a last digit at every exponent a double prints with, -324 to 0 and 5 to 308", () => {
    const exponents = new Set(VALUES.map((value) => decimalOf(value).exponent));
    const expected = Array.from({ length: 633 }, (_, i) => i - 324).filter((exponent) => exponent <= 0 || exponent >= 5);
    expect([...exponents].sort((a, b) => a - b)).toEqual(expected);
    // Half of them with 17 digits, the most a double prints
    expect(VALUES.filter((value) => String(decimalOf(value).coefficient).length === 17).length).toBeGreaterThan(600);
  });

  test("should give each array the exact decimal sum it promises", () => {
    const found: string[] = [];
    const cases = [
      ...exponentArrays(),
      ...[...PAST_SAFE, ...BOTH_ENDS].map(([, values, sum]) => ({ values, sum })),
    ];
    for (const { values, sum } of cases) {
      if (!Object.is(decimalSum(values), sum) && found.length < 10) {
        found.push(`[${values.slice(0, 4).map(show).join(", ")}${values.length > 4 ? ", ..." : ""}]: ${show(decimalSum(values))}, not ${show(sum)}`);
      }
    }
    expect(found).toEqual([]);
    expect(exponentArrays()).toHaveLength(VALUES.length * 9);
    expect(exponentPairs()).toHaveLength(VALUES.length * 4);
  });

  test("should print BIG in full, with 21 digits", () => {
    expect(String(BIG)).toBe("999999999999999900000");
  });

  test("should count the calls to BigInt, and put BigInt back", () => {
    const original = globalThis.BigInt;
    expect(bigintConversions(() => BigInt(1) + BigInt("2"))).toBe(2);
    expect(bigintConversions(() => 1n + 2n)).toBe(0);
    expect(() =>
      bigintConversions(() => {
        throw new Error("thrown");
      })
    ).toThrow("thrown");
    expect(globalThis.BigInt).toBe(original);
  });
});
