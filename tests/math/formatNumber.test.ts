import { describe, expect, test } from "vitest";
import { expectError } from "../helpers/errors";
import { NOT_PROPS, withAnyProps } from "../helpers/props";
import { math } from "../helpers/subject";

const { formatNumber } = math;
const callFormatNumber = withAnyProps(formatNumber);

const PROPS_ERROR = "props must be an object";
const NUMBER_ERROR = "number must be a number";
const FINITE_ERROR = "number must be a finite number";
const INTEGER_ERROR = "decimalPlaces must be an integer";

describe("formatNumber", () => {
  test("should format the number to the specified number of decimal places", () => {
    const result = formatNumber({ number: 3.1415926535, decimalPlaces: 2 });
    expect(result).toBe(3.14);
  });

  test("should format the number to zero decimal places", () => {
    const result = formatNumber({ number: 3.1415926535, decimalPlaces: 0 });
    expect(result).toBe(3);
  });

  test("should treat decimalPlaces -0 as zero decimal places", () => {
    expect(formatNumber({ number: 3.1415926535, decimalPlaces: -0 })).toBe(3);
    expect(formatNumber({ number: 2.5, decimalPlaces: -0 })).toBe(3);
    expect(formatNumber({ number: -2.5, decimalPlaces: -0 })).toBe(-3);
    expect(formatNumber({ number: -0.4, decimalPlaces: -0 })).toBe(0);
  });

  test("should round half away from zero without floating-point errors", () => {
    // Number.prototype.toFixed gets these wrong (1.005.toFixed(2) === "1.00")
    expect(formatNumber({ number: 1.005, decimalPlaces: 2 })).toBe(1.01);
    expect(formatNumber({ number: 1.255, decimalPlaces: 2 })).toBe(1.26);
    expect(formatNumber({ number: 1.45, decimalPlaces: 1 })).toBe(1.5);
    expect(formatNumber({ number: -1.005, decimalPlaces: 2 })).toBe(-1.01);
    expect(formatNumber({ number: 2.5, decimalPlaces: 0 })).toBe(3);
    expect(formatNumber({ number: -2.5, decimalPlaces: 0 })).toBe(-3);
    expect(formatNumber({ number: 0.1 + 0.2, decimalPlaces: 2 })).toBe(0.3);
  });

  test("should handle numbers written in exponential notation", () => {
    expect(formatNumber({ number: 1.5e-7, decimalPlaces: 7 })).toBe(2e-7);
    expect(formatNumber({ number: 1e-7, decimalPlaces: 2 })).toBe(0);
    expect(formatNumber({ number: 1e21, decimalPlaces: 2 })).toBe(1e21);
    expect(formatNumber({ number: 1e300, decimalPlaces: 100 })).toBe(1e300);
  });

  test("should return integers unchanged", () => {
    expect(formatNumber({ number: 42, decimalPlaces: 3 })).toBe(42);
    expect(formatNumber({ number: -7, decimalPlaces: 0 })).toBe(-7);
  });

  test("should never return negative zero", () => {
    expect(formatNumber({ number: -0.001, decimalPlaces: 2 })).toBe(0);
    expect(formatNumber({ number: -0, decimalPlaces: 2 })).toBe(0);
  });

  test("should accept up to 100 decimal places", () => {
    expect(formatNumber({ number: 1.5, decimalPlaces: 100 })).toBe(1.5);
  });

  describe("props", () => {
    test.each<readonly [string, unknown]>([["undefined", undefined], ...NOT_PROPS])(
      "should throw a TypeError if props is %s",
      (_label, props) => {
        expectError(() => callFormatNumber(props), TypeError, PROPS_ERROR);
      }
    );

    test("should throw a TypeError if called without props", () => {
      expectError(() => callFormatNumber(), TypeError, PROPS_ERROR);
    });

    test("should accept an empty object as props and then check number", () => {
      expectError(() => callFormatNumber({}), TypeError, NUMBER_ERROR);
    });

    test("should accept props without a prototype", () => {
      const props = Object.assign(Object.create(null), {
        number: 1.25,
        decimalPlaces: 1,
      });
      expect(formatNumber(props)).toBe(1.3);
    });

    test("should read the fields from getters of a class instance", () => {
      class Rounding {
        get number() {
          return 1.25;
        }
        get decimalPlaces() {
          return 1;
        }
      }
      expect(formatNumber(new Rounding())).toBe(1.3);
    });
  });

  describe("number", () => {
    test.each([
      ["a numeric string", "3.14"],
      ["null", null],
      ["a bigint", 1n],
    ])("should throw a TypeError if number is %s", (_label, number) => {
      expectError(
        () => callFormatNumber({ number, decimalPlaces: 2 }),
        TypeError,
        NUMBER_ERROR
      );
    });

    test("should throw a TypeError if number is missing", () => {
      expectError(
        () => callFormatNumber({ decimalPlaces: 2 }),
        TypeError,
        NUMBER_ERROR
      );
    });

    test.each([Infinity, -Infinity, NaN])(
      "should throw a RangeError if number is %o",
      (number) => {
        expectError(
          () => formatNumber({ number, decimalPlaces: 2 }),
          RangeError,
          FINITE_ERROR
        );
      }
    );
  });

  describe("decimalPlaces", () => {
    test.each([
      ["a numeric string", "2"],
      ["null", null],
    ])("should throw a TypeError if decimalPlaces is %s", (_label, decimalPlaces) => {
      expectError(
        () => callFormatNumber({ number: 3.14, decimalPlaces }),
        TypeError,
        INTEGER_ERROR
      );
    });

    test("should throw a TypeError if decimalPlaces is missing", () => {
      expectError(
        () => callFormatNumber({ number: 3.14 }),
        TypeError,
        INTEGER_ERROR
      );
    });

    test.each([2.5, NaN, Infinity, -Infinity])(
      "should throw a RangeError if decimalPlaces is %o",
      (decimalPlaces) => {
        expectError(
          () => formatNumber({ number: 3.14, decimalPlaces }),
          RangeError,
          INTEGER_ERROR
        );
      }
    );

    test("should throw a RangeError if decimalPlaces is negative", () => {
      expectError(
        () => formatNumber({ number: 3.14, decimalPlaces: -1 }),
        RangeError,
        "decimalPlaces must be non-negative"
      );
    });

    test("should throw a RangeError if decimalPlaces is greater than 100", () => {
      expectError(
        () => formatNumber({ number: 3.14, decimalPlaces: 101 }),
        RangeError,
        "decimalPlaces must be at most 100"
      );
    });
  });

  describe("validation order", () => {
    test("should check number before decimalPlaces", () => {
      expectError(
        () => formatNumber({ number: NaN, decimalPlaces: -1 }),
        RangeError,
        FINITE_ERROR
      );
      expectError(
        () => callFormatNumber({ number: "x", decimalPlaces: "y" }),
        TypeError,
        NUMBER_ERROR
      );
    });

    test("should check props before the fields", () => {
      expectError(
        () => callFormatNumber(Object.assign([], { number: "x" })),
        TypeError,
        PROPS_ERROR
      );
    });
  });
});
