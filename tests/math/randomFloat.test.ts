import { describe, expect, test } from "vitest";
import { expectError } from "../helpers/errors";
import { NOT_PROPS, withAnyProps } from "../helpers/props";
import { MAX_RANDOM, withRandom } from "../helpers/random";
import { math } from "../helpers/subject";
import { NOT_NUMBERS } from "../helpers/values";

const { randomFloat } = math;
const callRandomFloat = withAnyProps(randomFloat);

// Calls randomFloat with Math.random returning `randoms` in order (the last
// one repeats); gives the result and how many times Math.random was called
const draw = (randoms: readonly number[], props?: math.RandomFloatProps) =>
  withRandom(randoms, () => randomFloat(props));

const MAX_VALUE = Number.MAX_VALUE;
const MIN_VALUE = Number.MIN_VALUE;

const PROPS_ERROR = "props must be an object if defined";
const MIN_ERROR = "min must be a finite number";
const MAX_ERROR = "max must be a finite number";
const ORDER_ERROR = "min must be less than or equal to max";
const MAX_DEFAULT = " (max defaults to 1)";
const MIN_DEFAULT = " (min defaults to 0)";

const NOT_FINITE = [NaN, Infinity, -Infinity];

type ErrorClass = new (message?: string) => Error;
type Range = { min: number; max: number };

describe("randomFloat", () => {
  describe("generation", () => {
    test.each([0, 1e-10, 0.1, 0.5, 0.999, MAX_RANDOM])(
      "should give Math.random itself by default (%o)",
      (random) => {
        expect(draw([random])).toEqual({ result: random, calls: 1 });
        expect(draw([random], {})).toEqual({ result: random, calls: 1 });
      }
    );

    test.each<Range>([
      { min: -5, max: 5 },
      { min: 1, max: 6 },
      { min: 0, max: 10 },
      { min: -1, max: -0 },
      { min: 0.1, max: 0.2 },
      { min: -1e300, max: 1e300 },
    ])("should map Math.random onto [$min, $max), with one call", (range) => {
      const randoms = [0, 0.25, 0.5, 0.75, 0.999];
      expect(randoms.map((random) => draw([random], range))).toEqual(
        randoms.map((random) => ({
          result: range.min + random * (range.max - range.min),
          calls: 1,
        }))
      );
    });

    test("should include min and stay below max without drawing again", () => {
      expect(draw([0], { min: 3, max: 7 })).toEqual({ result: 3, calls: 1 });
      expect(draw([MAX_RANDOM], { min: 0, max: 1 })).toEqual({ result: MAX_RANDOM, calls: 1 });
      expect(draw([MAX_RANDOM], { min: 0, max: 10 })).toEqual({ result: 9.999999999999998, calls: 1 });
    });

    // In these intervals min + Math.random() * (max - min) rounds to max when
    // Math.random() is close to 1, so randomFloat draws again
    test.each<Range>([
      { min: 1, max: 2 },
      { min: 3, max: 7 },
      { min: 0.1, max: 0.2 },
      { min: -2, max: -1 },
      { min: 2 ** 52, max: 2 ** 53 },
      { min: 1, max: 1 + Number.EPSILON },
      { min: 0, max: MIN_VALUE },
      { min: 1e15, max: 1e15 + 1 },
    ])("should draw again when the result rounds to max in [$min, $max)", (range) => {
      // The case is real: the plain formula gives max
      expect(range.min + MAX_RANDOM * (range.max - range.min)).toBe(range.max);
      expect(draw([MAX_RANDOM, 0], range)).toEqual({ result: range.min, calls: 2 });
      expect(draw([MAX_RANDOM, MAX_RANDOM, MAX_RANDOM, 0], range)).toEqual({
        result: range.min,
        calls: 4,
      });
    });

    test.each<Range>([
      { min: 1, max: 2 },
      { min: -2, max: -1 },
      { min: 3, max: 7 },
    ])("should return min after 64 draws that all give max in [$min, $max)", (range) => {
      expect(draw([MAX_RANDOM], range)).toEqual({ result: range.min, calls: 64 });
    });

    // max - min is Infinity there, so the computation must not overflow
    test("should handle a width above Number.MAX_VALUE", () => {
      const range = { min: -MAX_VALUE, max: MAX_VALUE };
      expect(draw([0], range)).toEqual({ result: -MAX_VALUE, calls: 1 });
      expect(draw([0.25], range)).toEqual({ result: -MAX_VALUE / 2, calls: 1 });
      expect(draw([0.5], range)).toEqual({ result: 0, calls: 1 });

      const { result, calls } = draw([MAX_RANDOM], range);
      expect(calls).toBe(1);
      expect(result).toBeLessThan(MAX_VALUE);
      expect(result).toBeGreaterThan(MAX_VALUE * (1 - 2 ** -50));
    });

    test.each([0, 1e-10, 0.3, 0.5, 0.7, 0.999, MAX_RANDOM])(
      "should stay finite and in range over the widest interval (%o)",
      (random) => {
        const { result } = draw([random], { min: -MAX_VALUE, max: MAX_VALUE });
        expect(Number.isFinite(result)).toBe(true);
        expect(result).toBeGreaterThanOrEqual(-MAX_VALUE);
        expect(result).toBeLessThan(MAX_VALUE);
      }
    );

    // [min, min) is empty: min is returned, and Math.random is still called
    // once, so a mocked sequence stays aligned
    test.each<Range>([
      { min: 5, max: 5 },
      { min: 1, max: 1 },
      { min: -MAX_VALUE, max: -MAX_VALUE },
      { min: MAX_VALUE, max: MAX_VALUE },
    ])("should return min when min equals max ($min), with one call", (range) => {
      expect(draw([0.5], range)).toEqual({ result: range.min, calls: 1 });
      expect(draw([MAX_RANDOM], range)).toEqual({ result: range.min, calls: 1 });
    });

    test("should default min to 0 and max to 1, one at a time", () => {
      expect(draw([0.5], { min: 0.5 })).toEqual({ result: 0.75, calls: 1 });
      expect(draw([0.5], { max: 4 })).toEqual({ result: 2, calls: 1 });
      expect(draw([0.5], { min: -1 })).toEqual({ result: 0, calls: 1 });
      expect(draw([0.5], { min: 1 })).toEqual({ result: 1, calls: 1 });
      expect(draw([0.5], { max: 0 })).toEqual({ result: 0, calls: 1 });
    });

    // toBe uses Object.is, so -0 would not match 0
    test.each<readonly [label: string, randoms: number[], props: math.RandomFloatProps, calls: number]>([
      ["min and max -0", [0.5], { min: -0, max: -0 }, 1],
      ["max -0 and min omitted", [0.5], { max: -0 }, 1],
      ["min -0 and max omitted", [0], { min: -0 }, 1],
      ["min -0 and Math.random 0", [0], { min: -0, max: 1 }, 1],
      ["min -0 after a draw again", [MAX_RANDOM, 0], { min: -0, max: MIN_VALUE }, 2],
      ["min -0 after 64 draws", [MAX_RANDOM], { min: -0, max: MIN_VALUE }, 64],
    ])("should never return -0 (%s)", (_label, randoms, props, calls) => {
      const run = draw(randoms, props);
      expect(run.result).toBe(0);
      expect(run.calls).toBe(calls);
    });

    test.each<Range>([
      { min: 0, max: 1 },
      { min: 1, max: 2 },
      { min: -1, max: -0 },
      { min: -MAX_VALUE, max: MAX_VALUE },
      { min: 1e15, max: 1e15 + 1 },
      { min: -0, max: MIN_VALUE },
    ])("should stay in [$min, $max) with the real Math.random", (range) => {
      const outside: number[] = [];
      for (let i = 0; i < 10_000; i++) {
        const result = randomFloat(range);
        if (!(result >= range.min && result < range.max) || Object.is(result, -0)) {
          outside.push(result);
        }
      }
      expect(outside).toEqual([]);
    });

    // A loose check that the results spread over the interval: with 10,000
    // draws, a mean outside 5 ± 0.2 is a 7-sigma event
    test("should spread the real draws over the interval", () => {
      const results = Array.from({ length: 10_000 }, () => randomFloat({ min: 0, max: 10 }));
      const mean = results.reduce((sum, value) => sum + value, 0) / results.length;
      expect(Math.abs(mean - 5)).toBeLessThan(0.2);
      expect(Math.min(...results)).toBeLessThan(1);
      expect(Math.max(...results)).toBeGreaterThan(9);
    });
  });

  describe("props", () => {
    test("should accept no props, undefined and an empty object", () => {
      expect(draw([0.5])).toEqual({ result: 0.5, calls: 1 });
      expect(withRandom([0.5], () => randomFloat(undefined)).result).toBe(0.5);
      expect(withRandom([0.5], () => randomFloat({})).result).toBe(0.5);
    });

    test.each(NOT_PROPS)("should throw a TypeError if props is %s", (_label, props) => {
      expectError(() => callRandomFloat(props), TypeError, PROPS_ERROR);
    });

    test("should accept props without a prototype", () => {
      const props = Object.assign(Object.create(null), { min: 2, max: 4 });
      expect(withRandom([0.5], () => randomFloat(props)).result).toBe(3);
    });

    test("should read min and max from getters of a class instance", () => {
      class Range {
        get min() {
          return 2;
        }
        get max() {
          return 4;
        }
      }
      expect(withRandom([0.5], () => randomFloat(new Range())).result).toBe(3);
    });

    test("should not call Math.random when the props are not valid", () => {
      const run = withRandom([0.5], () =>
        expectError(() => callRandomFloat({ min: 5, max: 1 }), RangeError, ORDER_ERROR)
      );
      expect(run.calls).toBe(0);
    });
  });

  describe.each<readonly [string, string, (value: unknown) => unknown]>([
    ["min", MIN_ERROR, (min) => ({ min, max: 10 })],
    ["max", MAX_ERROR, (max) => ({ min: 0, max })],
  ])("%s", (field, message, propsWith) => {
    test.each(NOT_NUMBERS)(`should throw a TypeError if ${field} is %s`, (_label, value) => {
      expectError(() => callRandomFloat(propsWith(value)), TypeError, message);
    });

    test.each(NOT_FINITE)(`should throw a RangeError if ${field} is %o`, (value) => {
      expectError(() => callRandomFloat(propsWith(value)), RangeError, message);
      expectError(() => callRandomFloat({ [field]: value }), RangeError, message);
    });
  });

  describe("limits", () => {
    test.each<readonly [string, math.RandomFloatProps, string]>([
      ["both given", { min: 5, max: 1 }, ORDER_ERROR],
      ["both given, at the extremes", { min: MAX_VALUE, max: -MAX_VALUE }, ORDER_ERROR],
      ["max omitted", { min: 2 }, ORDER_ERROR + MAX_DEFAULT],
      ["max undefined", { min: 2, max: undefined }, ORDER_ERROR + MAX_DEFAULT],
      ["max omitted, min just above 1", { min: 1 + Number.EPSILON }, ORDER_ERROR + MAX_DEFAULT],
      ["min omitted", { max: -1 }, ORDER_ERROR + MIN_DEFAULT],
      ["min undefined", { min: undefined, max: -1 }, ORDER_ERROR + MIN_DEFAULT],
      ["min omitted, max just below 0", { max: -MIN_VALUE }, ORDER_ERROR + MIN_DEFAULT],
    ])("should throw a RangeError if min is greater than max (%s)", (_label, props, message) => {
      expectError(() => randomFloat(props), RangeError, message);
    });

    test("should accept the widest finite interval", () => {
      expect(draw([0], { min: -MAX_VALUE, max: MAX_VALUE }).result).toBe(-MAX_VALUE);
    });
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown, ErrorClass, string]>([
      ["props before the fields", Object.assign([], { min: "a" }), TypeError, PROPS_ERROR],
      ["the type of min before max", { min: "a", max: NaN }, TypeError, MIN_ERROR],
      ["the range of min before the type of max", { min: Infinity, max: "a" }, RangeError, MIN_ERROR],
      ["an infinite min before the relation", { min: Infinity }, RangeError, MIN_ERROR],
      ["the type of max before the relation", { min: 5, max: "a" }, TypeError, MAX_ERROR],
      ["an infinite max before the relation", { min: 5, max: -Infinity }, RangeError, MAX_ERROR],
      ["an infinite max before the relation, min omitted", { max: -Infinity }, RangeError, MAX_ERROR],
    ])("should report %s", (_label, props, type, message) => {
      expectError(() => callRandomFloat(props), type, message);
    });
  });
});
