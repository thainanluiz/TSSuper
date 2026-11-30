import { describe, expect, test } from "vitest";
import { expectError } from "../helpers/errors";
import { NOT_PROPS, withAnyProps } from "../helpers/props";
import { MAX_RANDOM, withRandom } from "../helpers/random";
import { math } from "../helpers/subject";

const { randomInt } = math;
const callRandomInt = withAnyProps(randomInt);

// Calls randomInt with Math.random returning `randoms` in order (the last one
// repeats); gives the result and how many times Math.random was called
const draw = (randoms: readonly number[], props?: math.RandomIntProps) =>
  withRandom(randoms, () => randomInt(props));

const MAX_SAFE = Number.MAX_SAFE_INTEGER;

const PROPS_ERROR = "props must be an object if defined";
const MIN_ERROR =
  "min must be a safe integer (between -9007199254740991 and 9007199254740991)";
const MAX_ERROR =
  "max must be a safe integer (between -9007199254740991 and 9007199254740991)";
const ORDER_ERROR = "min must be less than or equal to max";
const SPAN_ERROR = "max - min must be at most 9007199254740991";
const MAX_DEFAULT = " (max defaults to 10)";
const MIN_DEFAULT = " (min defaults to 0)";

type ErrorClass = new (message?: string) => Error;

// Values of the wrong type (TypeError) and numbers that are not safe integers (RangeError)
const NOT_NUMBERS: ReadonlyArray<readonly [string, unknown]> = [
  ["a numeric string", "1"],
  ["null", null],
  ["a boolean", true],
  ["a bigint", 1n],
];
const NOT_SAFE_INTEGERS = [
  NaN,
  Infinity,
  -Infinity,
  2.5,
  2 ** 53,
  -(2 ** 53),
  1e300,
  -Number.MAX_VALUE,
];

describe("randomInt", () => {
  describe("generation", () => {
    test("should generate a random integer between min and max", () => {
      const result = randomInt({ min: 1, max: 10 });
      expect(Number.isInteger(result)).toBe(true);
      expect(result).toBeGreaterThanOrEqual(1);
      expect(result).toBeLessThanOrEqual(10);
    });

    test("should include both min and max in the range", () => {
      expect(draw([0], { min: -5, max: 5 })).toEqual({ result: -5, calls: 1 });
      expect(draw([MAX_RANDOM], { min: -5, max: 5 })).toEqual({ result: 5, calls: 1 });
    });

    test("should return min when min equals max", () => {
      expect(randomInt({ min: 7, max: 7 })).toBe(7);
    });

    test("should default to the range 0..10", () => {
      expect(draw([0])).toEqual({ result: 0, calls: 1 });
      expect(draw([0], {})).toEqual({ result: 0, calls: 1 });
      expect(draw([MAX_RANDOM])).toEqual({ result: 10, calls: 1 });
      expect(draw([MAX_RANDOM], { min: 5 })).toEqual({ result: 10, calls: 1 });
      expect(draw([MAX_RANDOM], { max: 3 })).toEqual({ result: 3, calls: 1 });
    });

    // Up to 2^32 values the result is the same as before, for every
    // Math.random value, with a single call
    test.each([
      { min: -5, max: 5 },
      { min: 1, max: 6 },
      { min: 0, max: 0 },
      { min: -(2 ** 31), max: 2 ** 31 - 1 },
      { min: 1, max: 2 ** 32 },
    ])("should map Math.random as before, with one call, from $min to $max", (range) => {
      const randoms = [0, 1e-10, 0.1, 0.25, 0.5, 0.999, MAX_RANDOM];
      expect(randoms.map((random) => draw([random], range))).toEqual(
        randoms.map((random) => ({
          result: Math.floor(random * (range.max - range.min + 1)) + range.min,
          calls: 1,
        }))
      );
    });

    test("should use two calls per draw above 2^32 values", () => {
      // 2^32 values, then 2^32 + 1 values
      expect(draw([0], { min: 1, max: 2 ** 32 })).toEqual({ result: 1, calls: 1 });
      expect(draw([0], { min: 0, max: 2 ** 32 })).toEqual({ result: 0, calls: 2 });
    });

    test("should reach odd values and the maximum in 0..MAX_SAFE_INTEGER", () => {
      expect(draw([0, 2 ** -32], { min: 0, max: MAX_SAFE })).toEqual({
        result: 1,
        calls: 2,
      });
      expect(draw([MAX_RANDOM, MAX_RANDOM], { min: 0, max: MAX_SAFE })).toEqual({
        result: MAX_SAFE,
        calls: 2,
      });
    });

    test("should add min to the 53-bit draw", () => {
      expect(draw([0, 2 ** -32], { min: -(2 ** 51), max: 2 ** 52 })).toEqual({
        result: -(2 ** 51) + 1,
        calls: 2,
      });
    });

    test("should draw again when the 53-bit value falls in the biased tail", () => {
      // 2^52 + 1 values: the first draw (2^53 - 1) is rejected, the second (0) is used
      expect(draw([MAX_RANDOM, MAX_RANDOM, 0, 0], { min: 0, max: 2 ** 52 })).toEqual({
        result: 0,
        calls: 4,
      });
    });

    test("should stop after 64 rejected draws instead of looping forever", () => {
      // 3 * 2^51 values: 2^53 - 1 is always rejected, so the last draw is used
      expect(draw([MAX_RANDOM], { min: 0, max: 3 * 2 ** 51 - 1 })).toEqual({
        result: 2251799813685247,
        calls: 128,
      });
    });

    test.each([0, 0.5, MAX_RANDOM])(
      "should stay in range and stop when Math.random always returns %o",
      (random) => {
        const min = -(2 ** 51);
        const max = 2 ** 52;
        const { result, calls } = draw([random], { min, max });

        expect(Number.isSafeInteger(result)).toBe(true);
        expect(result).toBeGreaterThanOrEqual(min);
        expect(result).toBeLessThanOrEqual(max);
        expect(calls).toBeLessThanOrEqual(128);
      }
    );
  });

  describe("props", () => {
    test("should accept no props, undefined and an empty object", () => {
      expect(withRandom([0], () => randomInt()).result).toBe(0);
      expect(withRandom([0], () => randomInt(undefined)).result).toBe(0);
      expect(withRandom([0], () => randomInt({})).result).toBe(0);
    });

    test.each(NOT_PROPS)("should throw a TypeError if props is %s", (_label, props) => {
      expectError(() => callRandomInt(props), TypeError, PROPS_ERROR);
    });

    test("should accept props without a prototype", () => {
      const props = Object.assign(Object.create(null), { min: 3, max: 3 });
      expect(randomInt(props)).toBe(3);
    });

    test("should read min and max from getters of a class instance", () => {
      class Range {
        get min() {
          return 4;
        }
        get max() {
          return 4;
        }
      }
      expect(randomInt(new Range())).toBe(4);
    });
  });

  describe.each<readonly [string, string, (value: unknown) => unknown]>([
    ["min", MIN_ERROR, (min) => ({ min, max: 10 })],
    ["max", MAX_ERROR, (max) => ({ min: 0, max })],
  ])("%s", (field, message, propsWith) => {
    test.each(NOT_NUMBERS)(`should throw a TypeError if ${field} is %s`, (_label, value) => {
      expectError(() => callRandomInt(propsWith(value)), TypeError, message);
    });

    test.each(NOT_SAFE_INTEGERS)(
      `should throw a RangeError if ${field} is %o`,
      (value) => {
        expectError(() => callRandomInt(propsWith(value)), RangeError, message);
      }
    );
  });

  describe("limits", () => {
    test("should accept the largest and smallest safe integers", () => {
      expect(randomInt({ min: MAX_SAFE, max: MAX_SAFE })).toBe(MAX_SAFE);
      expect(randomInt({ min: -MAX_SAFE, max: -MAX_SAFE })).toBe(-MAX_SAFE);
    });

    test("should accept -0 and never return -0", () => {
      // toBe uses Object.is, so -0 would not match 0
      expect(draw([0], { min: -0, max: -0 }).result).toBe(0);
      expect(draw([0], { min: -0, max: 0 }).result).toBe(0);
      expect(draw([0], { min: 0, max: -0 }).result).toBe(0);
      expect(draw([0], { max: -0 }).result).toBe(0);
    });

    test.each<readonly [string, math.RandomIntProps, string]>([
      ["both given", { min: 5, max: 1 }, ORDER_ERROR],
      ["max omitted", { min: 15 }, ORDER_ERROR + MAX_DEFAULT],
      ["max undefined", { min: 15, max: undefined }, ORDER_ERROR + MAX_DEFAULT],
      ["min omitted", { max: -5 }, ORDER_ERROR + MIN_DEFAULT],
      ["min undefined", { min: undefined, max: -5 }, ORDER_ERROR + MIN_DEFAULT],
    ])(
      "should throw a RangeError if min is greater than max (%s)",
      (_label, props, message) => {
        expectError(() => randomInt(props), RangeError, message);
      }
    );

    test.each<readonly [string, math.RandomIntProps, string]>([
      ["both given", { min: -1, max: MAX_SAFE }, SPAN_ERROR],
      ["whole safe range", { min: -MAX_SAFE, max: MAX_SAFE }, SPAN_ERROR],
      ["max omitted", { min: -MAX_SAFE }, SPAN_ERROR + MAX_DEFAULT],
      ["max omitted, at the edge", { min: -9007199254740982 }, SPAN_ERROR + MAX_DEFAULT],
      ["max undefined", { min: -MAX_SAFE, max: undefined }, SPAN_ERROR + MAX_DEFAULT],
    ])(
      "should throw a RangeError if max - min is not a safe integer (%s)",
      (_label, props, message) => {
        expectError(() => randomInt(props), RangeError, message);
      }
    );

    test("should accept max - min up to MAX_SAFE_INTEGER", () => {
      expect(draw([0], { min: 0, max: MAX_SAFE }).result).toBe(0);
      expect(draw([0], { min: -MAX_SAFE, max: 0 }).result).toBe(-MAX_SAFE);
      expect(draw([0], { min: -9007199254740981 }).result).toBe(-9007199254740981);
    });
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown, ErrorClass, string]>([
      ["props before the fields", Object.assign([], { min: "a" }), TypeError, PROPS_ERROR],
      ["the type of min before max", { min: "a", max: NaN }, TypeError, MIN_ERROR],
      ["the range of min before the type of max", { min: 2.5, max: "a" }, RangeError, MIN_ERROR],
      ["an unsafe min before the relation", { min: 2 ** 60, max: 1 }, RangeError, MIN_ERROR],
      ["the type of max before the relation", { min: 15, max: "a" }, TypeError, MAX_ERROR],
      ["an unsafe max before the relation", { min: 15, max: -(2 ** 60) }, RangeError, MAX_ERROR],
    ])("should report %s", (_label, props, type, message) => {
      expectError(() => callRandomInt(props), type, message);
    });
  });
});
