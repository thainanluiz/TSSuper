import { describe, expect, test } from "vitest";
import { expectError } from "../helpers/errors";
import { NOT_PROPS, withAnyArgs } from "../helpers/props";
import { seeded } from "../helpers/seeded";
import { math } from "../helpers/subject";
import { NOT_NUMBERS } from "../helpers/values";

const { round, formatNumber } = math;
const callRound = withAnyArgs(round);

const VALUE_ERROR = "value must be a finite number";
const OPTIONS_ERROR = "options must be an object if defined";
const PLACES_ERROR = "decimalPlaces must be an integer (between 0 and 100)";

const MAX_VALUE = Number.MAX_VALUE;
const MIN_VALUE = Number.MIN_VALUE;

type ErrorClass = new (message?: string) => Error;

/** A number as text, telling -0 apart from 0. */
const show = (value: number) => (Object.is(value, -0) ? "-0" : String(value));

describe("round", () => {
  describe("result", () => {
    test.each<readonly [value: number, decimalPlaces: number, expected: number]>([
      [3.14159, 2, 3.14],
      [3.1415926535, 0, 3],
      [123.456, 2, 123.46],
      [1.2, 2, 1.2],
      [42, 3, 42],
      [-7, 0, -7],
      [1.5, 100, 1.5],
      [MAX_VALUE, 2, MAX_VALUE],
    ])("should round %o to %o decimal places as %o", (value, decimalPlaces, expected) => {
      expect(round(value, { decimalPlaces })).toBe(expected);
    });

    // Number.prototype.toFixed gets some of these wrong (1.005.toFixed(2) === "1.00")
    test.each<readonly [value: number, decimalPlaces: number, expected: number]>([
      [1.005, 2, 1.01],
      [1.255, 2, 1.26],
      [1.45, 1, 1.5],
      [-1.005, 2, -1.01],
      [2.5, 0, 3],
      [-2.5, 0, -3],
      [0.5, 0, 1],
      [-0.5, 0, -1],
      [0.1 + 0.2, 2, 0.3],
    ])(
      "should round the decimal value, halves away from zero: %o to %o places is %o",
      (value, decimalPlaces, expected) => {
        expect(round(value, { decimalPlaces })).toBe(expected);
      }
    );

    test.each<readonly [value: number, decimalPlaces: number, expected: number]>([
      [1.5e-7, 7, 2e-7],
      [1e-7, 2, 0],
      [1e21, 2, 1e21],
      [1e300, 100, 1e300],
      [MIN_VALUE, 100, 0],
    ])("should handle exponential notation: %o to %o places is %o", (value, decimalPlaces, expected) => {
      expect(round(value, { decimalPlaces })).toBe(expected);
    });

    test("should round to 0 decimal places by default", () => {
      expect(round(2.5)).toBe(3);
      expect(round(2.5, undefined)).toBe(3);
      expect(round(2.5, {})).toBe(3);
      expect(round(2.5, { decimalPlaces: undefined })).toBe(3);
      expect(round(2.4)).toBe(2);
      expect(round(1.005)).toBe(1);
      // Math.round(-2.5) is -2: round goes away from zero
      expect(round(-2.5)).toBe(-3);
      expect(round(-2.4)).toBe(-2);
    });

    test("should treat decimalPlaces -0 as 0", () => {
      expect(round(2.5, { decimalPlaces: -0 })).toBe(3);
      expect(round(-2.5, { decimalPlaces: -0 })).toBe(-3);
      expect(round(3.1415926535, { decimalPlaces: -0 })).toBe(3);
    });

    test("should accept 0 and 100 decimal places", () => {
      expect(round(1.25, { decimalPlaces: 0 })).toBe(1);
      expect(round(1.25, { decimalPlaces: 100 })).toBe(1.25);
    });

    // toBe uses Object.is, so -0 would not match 0
    test.each<readonly [value: number, decimalPlaces: number | undefined]>([
      [-0, undefined],
      [-0, 2],
      [-0.4, undefined],
      [-0.001, 2],
      [-1e-7, 2],
      [-MIN_VALUE, 100],
    ])("should never return -0: %o to %o places", (value, decimalPlaces) => {
      expect(round(value, { decimalPlaces })).toBe(0);
    });
  });

  describe("value", () => {
    test.each<readonly [string, unknown]>([["undefined", undefined], ...NOT_NUMBERS])(
      "should throw a TypeError if value is %s",
      (_label, value) => {
        expectError(() => callRound(value), TypeError, VALUE_ERROR);
        expectError(() => callRound(value, { decimalPlaces: 2 }), TypeError, VALUE_ERROR);
      }
    );

    test("should throw a TypeError if called without arguments", () => {
      expectError(() => callRound(), TypeError, VALUE_ERROR);
    });

    test.each([NaN, Infinity, -Infinity])("should throw a RangeError if value is %o", (value) => {
      expectError(() => round(value), RangeError, VALUE_ERROR);
      expectError(() => round(value, { decimalPlaces: 2 }), RangeError, VALUE_ERROR);
    });
  });

  describe("options", () => {
    test.each(NOT_PROPS)("should throw a TypeError if options is %s", (_label, options) => {
      expectError(() => callRound(1.5, options), TypeError, OPTIONS_ERROR);
    });

    test("should accept options without a prototype", () => {
      const options = Object.assign(Object.create(null), { decimalPlaces: 1 });
      expect(round(1.25, options)).toBe(1.3);
    });

    test("should read decimalPlaces from a getter of a class instance", () => {
      class Places {
        get decimalPlaces() {
          return 1;
        }
      }
      expect(round(1.25, new Places())).toBe(1.3);
    });
  });

  describe("decimalPlaces", () => {
    test.each(NOT_NUMBERS)("should throw a TypeError if decimalPlaces is %s", (_label, decimalPlaces) => {
      expectError(() => callRound(1.5, { decimalPlaces }), TypeError, PLACES_ERROR);
    });

    test.each([2.5, NaN, Infinity, -Infinity, -1, 101, -MIN_VALUE, 1e300, 2 ** 53 + 2])(
      "should throw a RangeError if decimalPlaces is %o",
      (decimalPlaces) => {
        expectError(() => round(1.5, { decimalPlaces }), RangeError, PLACES_ERROR);
      }
    );
  });

  describe("validation order", () => {
    test.each<readonly [string, unknown, unknown, ErrorClass, string]>([
      ["the type of value before options", "a", null, TypeError, VALUE_ERROR],
      ["a NaN value before options", NaN, null, RangeError, VALUE_ERROR],
      ["the value before decimalPlaces", Infinity, { decimalPlaces: "a" }, RangeError, VALUE_ERROR],
      ["options before decimalPlaces", 1.5, Object.assign([], { decimalPlaces: "a" }), TypeError, OPTIONS_ERROR],
    ])("should report %s", (_label, value, options, type, message) => {
      expectError(() => callRound(value, options), type, message);
    });
  });

  // round and the deprecated formatNumber share the rounding, so for every
  // valid input they give the same number. The errors differ on purpose:
  // each function keeps its own messages
  describe("same rounding as formatNumber", () => {
    const PLACES = [0, 1, 2, 3, 7, 15, 16, 17, 20, 100];

    // The inputs where the two disagree (at most 10), as text
    function disagreements(inputs: Iterable<readonly [value: number, decimalPlaces: number]>) {
      const found: string[] = [];
      let compared = 0;
      for (const [value, decimalPlaces] of inputs) {
        compared++;
        const rounded = round(value, { decimalPlaces });
        const formatted = formatNumber({ number: value, decimalPlaces });
        if (!Object.is(rounded, formatted) && found.length < 10) {
          found.push(
            `${show(value)} to ${decimalPlaces} places: round gives ${show(rounded)}, formatNumber ${show(formatted)}`
          );
        }
      }
      return { compared, found };
    }

    test("should agree on the edge cases, for several decimal places", () => {
      const values = [
        0, -0, 1, -1, 0.5, -0.5, 1.5, 2.5, -2.5, 3.14159, 123.456, 0.1 + 0.2,
        1.005, -1.005, 1.255, 1.45, 8.345, 1.0049999999999999, 1.5e-7, 1e-7, 1e21, 1e300,
        2 ** 52 + 0.5, Number.EPSILON, MIN_VALUE, -MIN_VALUE, MAX_VALUE, -MAX_VALUE,
      ];
      const inputs = values.flatMap((value) => PLACES.map((places) => [value, places] as const));
      expect(disagreements(inputs)).toEqual({ compared: values.length * PLACES.length, found: [] });
    });

    // The decimal halves, where the rounding direction is decided
    test("should agree on every decimal half from -2000.5 to 2000.5, at 0 to 6 places", () => {
      function* halves() {
        for (let places = 0; places <= 6; places++) {
          for (let k = -2001; k <= 2000; k++) yield [(k + 0.5) / 10 ** places, places] as const;
        }
      }
      expect(disagreements(halves())).toEqual({ compared: 7 * 4002, found: [] });
    });

    test("should agree on 10,000 seeded numbers of every magnitude", () => {
      const next = seeded(20261130);
      const unit = () => next() / 2 ** 32;
      function* samples() {
        for (let i = 0; i < 10_000; i++) {
          const exponent = Math.floor(unit() * 61) - 30;
          const value = (next() % 2 === 0 ? 1 : -1) * (1 + unit() * 9) * 10 ** exponent;
          // Half at any number of places, half near the digits the value has
          const places =
            i % 2 === 0
              ? Math.floor(unit() * 101)
              : Math.min(100, Math.max(0, Math.floor(unit() * 18) - exponent));
          yield [value, places] as const;
        }
      }
      expect(disagreements(samples())).toEqual({ compared: 10_000, found: [] });
    });

    test("should round like formatNumber with 0 places when decimalPlaces is omitted", () => {
      const values = [2.5, -2.5, 0.5, -0.4, 1.005, 123.456, -0, 1e21, MIN_VALUE];
      for (const value of values) {
        expect(show(round(value))).toBe(show(formatNumber({ number: value, decimalPlaces: 0 })));
      }
    });
  });
});
