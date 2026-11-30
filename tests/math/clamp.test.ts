import { describe, expect, test } from "vitest";
import { expectError } from "../helpers/errors";
import { NOT_PROPS, withAnyArgs } from "../helpers/props";
import { math } from "../helpers/subject";
import { NOT_NUMBERS } from "../helpers/values";

const { clamp } = math;
const callClamp = withAnyArgs(clamp);

const VALUE_ERROR = "value must be a number (not NaN)";
const OPTIONS_ERROR = "options must be an object if defined";
const MIN_ERROR = "min must be a number (not NaN)";
const MAX_ERROR = "max must be a number (not NaN)";
const ORDER_ERROR = "min must be less than or equal to max";

const MAX_VALUE = Number.MAX_VALUE;
const MIN_VALUE = Number.MIN_VALUE;

type ErrorClass = new (message?: string) => Error;

describe("clamp", () => {
  describe("result", () => {
    test.each<readonly [value: number, options: math.ClampOptions, expected: number]>([
      [5, { min: 0, max: 10 }, 5],
      [-1, { min: 0, max: 10 }, 0],
      [11, { min: 0, max: 10 }, 10],
      [0, { min: 0, max: 10 }, 0],
      [10, { min: 0, max: 10 }, 10],
      [1.5, { min: 1.25, max: 1.75 }, 1.5],
      [2.5, { min: 1.25, max: 1.75 }, 1.75],
      [-7, { min: -5, max: -2 }, -5],
      [-1, { min: -5, max: -2 }, -2],
      [3, { min: 4, max: 4 }, 4],
      [MAX_VALUE, { min: -1, max: 1 }, 1],
      [-MAX_VALUE, { min: -1, max: 1 }, -1],
      [MIN_VALUE, { min: -1, max: 0 }, 0],
    ])("should clamp %o into %o as %o", (value, options, expected) => {
      expect(clamp(value, options)).toBe(expected);
    });

    test.each<readonly [value: number, options: math.ClampOptions, expected: number]>([
      [-3, { min: 0 }, 0],
      [3, { min: 0 }, 3],
      [12, { max: 10 }, 10],
      [3, { max: 10 }, 3],
    ])("should limit one side only: %o with %o is %o", (value, options, expected) => {
      expect(clamp(value, options)).toBe(expected);
    });

    test("should return the value when no bound is given", () => {
      expect(clamp(5)).toBe(5);
      expect(clamp(5, undefined)).toBe(5);
      expect(clamp(5, {})).toBe(5);
      expect(clamp(5, { min: undefined, max: undefined })).toBe(5);
      expect(clamp(-MAX_VALUE)).toBe(-MAX_VALUE);
    });

    test.each<readonly [value: number, options: math.ClampOptions | undefined, expected: number]>([
      [Infinity, undefined, Infinity],
      [-Infinity, undefined, -Infinity],
      [Infinity, { max: 10 }, 10],
      [-Infinity, { min: 0 }, 0],
      [1, { min: -Infinity, max: Infinity }, 1],
      [1, { min: Infinity }, Infinity],
      [1, { max: -Infinity }, -Infinity],
      [Infinity, { min: Infinity, max: Infinity }, Infinity],
    ])("should accept infinities: %o with %o is %o", (value, options, expected) => {
      expect(clamp(value, options)).toBe(expected);
    });

    // Math.min and Math.max order -0 before +0, and so does clamp. toBe uses
    // Object.is, so -0 and 0 do not match
    test.each<readonly [value: number, options: math.ClampOptions | undefined, expected: number]>([
      [-0, { min: 0 }, 0],
      [0, { min: -0, max: 10 }, 0],
      [-0, { min: -0, max: 0 }, -0],
      [0, { min: -10, max: -0 }, -0],
      [-0, undefined, -0],
      [-0, { min: -1, max: 1 }, -0],
      [0, { min: -1, max: 1 }, 0],
      [-0, { max: 0 }, -0],
      [0, { min: -0 }, 0],
      [5, { min: 0, max: -0 }, -0],
      [-5, { min: -0, max: 0 }, -0],
    ])("should order -0 before 0: %o with %o is %o", (value, options, expected) => {
      expect(clamp(value, options)).toBe(expected);
    });
  });

  describe("value", () => {
    test.each<readonly [string, unknown]>([["undefined", undefined], ...NOT_NUMBERS])(
      "should throw a TypeError if value is %s",
      (_label, value) => {
        expectError(() => callClamp(value), TypeError, VALUE_ERROR);
        expectError(() => callClamp(value, { min: 0, max: 10 }), TypeError, VALUE_ERROR);
      }
    );

    test("should throw a TypeError if called without arguments", () => {
      expectError(() => callClamp(), TypeError, VALUE_ERROR);
    });

    test("should throw a RangeError if value is NaN", () => {
      expectError(() => clamp(NaN), RangeError, VALUE_ERROR);
      expectError(() => clamp(NaN, { min: 0, max: 10 }), RangeError, VALUE_ERROR);
    });
  });

  describe("options", () => {
    test.each(NOT_PROPS)("should throw a TypeError if options is %s", (_label, options) => {
      expectError(() => callClamp(1, options), TypeError, OPTIONS_ERROR);
    });

    test("should accept options without a prototype", () => {
      const options = Object.assign(Object.create(null), { min: 0, max: 10 });
      expect(clamp(15, options)).toBe(10);
    });

    test("should read min and max from getters of a class instance", () => {
      class Bounds {
        get min() {
          return 0;
        }
        get max() {
          return 10;
        }
      }
      expect(clamp(-5, new Bounds())).toBe(0);
      expect(clamp(15, new Bounds())).toBe(10);
    });
  });

  describe.each<readonly [string, string, (bound: unknown) => unknown]>([
    ["min", MIN_ERROR, (min) => ({ min, max: 10 })],
    ["max", MAX_ERROR, (max) => ({ min: 0, max })],
  ])("%s", (field, message, optionsWith) => {
    test.each(NOT_NUMBERS)(`should throw a TypeError if ${field} is %s`, (_label, bound) => {
      expectError(() => callClamp(5, optionsWith(bound)), TypeError, message);
    });

    test(`should throw a RangeError if ${field} is NaN`, () => {
      expectError(() => callClamp(5, optionsWith(NaN)), RangeError, message);
      expectError(() => callClamp(5, { [field]: NaN }), RangeError, message);
    });

    test(`should use the default when ${field} is undefined`, () => {
      expect(callClamp(5, optionsWith(undefined))).toBe(5);
    });
  });

  describe("limits", () => {
    test.each<readonly [string, math.ClampOptions]>([
      ["5 and 1", { min: 5, max: 1 }],
      ["Infinity and -Infinity", { min: Infinity, max: -Infinity }],
      ["0 and -MIN_VALUE", { min: 0, max: -MIN_VALUE }],
      ["MAX_VALUE and -MAX_VALUE", { min: MAX_VALUE, max: -MAX_VALUE }],
    ])("should throw a RangeError if min is greater than max (%s)", (_label, options) => {
      expectError(() => clamp(5, options), RangeError, ORDER_ERROR);
    });

    test("should accept min equal to max, including 0 and -0", () => {
      expect(clamp(5, { min: 7, max: 7 })).toBe(7);
      expect(clamp(5, { min: -Infinity, max: -Infinity })).toBe(-Infinity);
      expect(clamp(5, { min: 0, max: -0 })).toBe(-0);
    });

    // With a bound omitted, its default (-Infinity or Infinity) can never be
    // on the wrong side, so the message needs no note about defaults
    test("should never fail the relation when a bound is omitted", () => {
      expect(clamp(5, { min: MAX_VALUE })).toBe(MAX_VALUE);
      expect(clamp(5, { max: -MAX_VALUE })).toBe(-MAX_VALUE);
    });
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown, unknown, ErrorClass, string]>([
      ["the type of value before options", "a", null, TypeError, VALUE_ERROR],
      ["a NaN value before options", NaN, null, RangeError, VALUE_ERROR],
      ["the value before the fields", NaN, { min: "a", max: NaN }, RangeError, VALUE_ERROR],
      ["the value before the relation", "a", { min: 5, max: 1 }, TypeError, VALUE_ERROR],
      ["options before the fields", 1, Object.assign([], { min: "a" }), TypeError, OPTIONS_ERROR],
      ["the type of min before max", 1, { min: "a", max: NaN }, TypeError, MIN_ERROR],
      ["a NaN min before the type of max", 1, { min: NaN, max: "a" }, RangeError, MIN_ERROR],
      ["the type of max before the relation", 1, { min: 5, max: "a" }, TypeError, MAX_ERROR],
      ["a NaN max before the relation", 1, { min: 5, max: NaN }, RangeError, MAX_ERROR],
    ])("should report %s", (_label, value, options, type, message) => {
      expectError(() => callClamp(value, options), type, message);
    });
  });
});
