import { describe, expect, test, vi } from "vitest";
import { MAX_WORD, withCrypto, withSeededCrypto } from "../helpers/crypto";
import { expectError } from "../helpers/errors";
import {
  BOUNDS,
  MIN_ERROR,
  NOT_NUMBERS,
  NOT_SAFE_INTEGERS,
  ORDER_CASES,
  ORDER_OF_CHECKS,
  PROPS_ERROR,
  SPAN_CASES,
} from "../helpers/intRange";
import { NOT_PROPS, withAnyProps } from "../helpers/props";
import { math } from "../helpers/subject";

const { randomInt, secureRandomInt } = math;
const callSecureRandomInt = withAnyProps(secureRandomInt);

// Calls secureRandomInt with crypto.getRandomValues giving `words` in order
// (the last one repeats); gives the result and what each call received
const draw = (words: readonly number[], props?: math.SecureRandomIntProps) =>
  withCrypto(words, () => secureRandomInt(props));

const EXHAUSTED_ERROR = "crypto.getRandomValues did not return a usable value in 64 draws";
const RUNTIME_ERROR = "crypto.getRandomValues is not available in this runtime";

const TWO_32 = 2 ** 32;
const TWO_53 = 2 ** 53;
const MAX_SAFE = Number.MAX_SAFE_INTEGER;

// The first value rejected for a range of n integers: the largest multiple of
// n that fits in the 32-bit word (up to 2^32 values) or in 53 bits (above).
// Below it, the values split evenly into n groups, so a result that is the
// value % n is exactly uniform
const limit32 = (n: number) => TWO_32 - (TWO_32 % n);
const limit53 = (n: number) => TWO_53 - (TWO_53 % n);

// The two words that make the 53-bit value `value`: its top 21 bits are the
// top bits of the first word (whose low 11 bits are ignored), its low 32
// bits the second word
const wordsOf = (value: number) => [Math.floor(value / TWO_32) * 2 ** 11, value % TWO_32];

// The same tables reject the same input of both functions, with the same
// error class and message
describe.each([
  ["randomInt", randomInt],
  ["secureRandomInt", secureRandomInt],
] as const)("range validation of %s", (_name, fn) => {
  const call = withAnyProps(fn);

  test.each(NOT_PROPS)("should throw a TypeError if props is %s", (_label, props) => {
    expectError(() => call(props), TypeError, PROPS_ERROR);
  });

  describe.each(BOUNDS)("%s", (field, message, propsWith) => {
    test.each(NOT_NUMBERS)(`should throw a TypeError if ${field} is %s`, (_label, value) => {
      expectError(() => call(propsWith(value)), TypeError, message);
    });

    test.each(NOT_SAFE_INTEGERS)(`should throw a RangeError if ${field} is %o`, (value) => {
      expectError(() => call(propsWith(value)), RangeError, message);
    });
  });

  test.each(ORDER_CASES)(
    "should throw a RangeError if min is greater than max (%s)",
    (_label, props, message) => {
      expectError(() => call(props), RangeError, message);
    }
  );

  test.each(SPAN_CASES)(
    "should throw a RangeError if max - min is not a safe integer (%s)",
    (_label, props, message) => {
      expectError(() => call(props), RangeError, message);
    }
  );

  test.each(ORDER_OF_CHECKS)("should report %s", (_label, props, type, message) => {
    expectError(() => call(props), type, message);
  });
});

describe("secureRandomInt", () => {
  describe("draws", () => {
    test("should call getRandomValues as a method of globalThis.crypto, with one word", () => {
      const run = draw([4], { min: 1, max: 6 });
      expect(run.result).toBe(5);
      expect(run.calls).toBe(1);
      expect(run.receivers[0]).toBe(globalThis.crypto);
      expect(run.arrays[0]).toBeInstanceOf(Uint32Array);
      expect((run.arrays[0] as Uint32Array).length).toBe(1);
    });

    test("should draw two words above 2^32 values", () => {
      const run = draw(wordsOf(1), { min: 0, max: TWO_32 });
      expect(run.result).toBe(1);
      expect(run.calls).toBe(1);
      expect(run.arrays[0]).toBeInstanceOf(Uint32Array);
      expect((run.arrays[0] as Uint32Array).length).toBe(2);
    });

    test("should refill the same array when it draws again", () => {
      const run = draw([MAX_WORD, 4], { min: 1, max: 6 });
      expect(run.result).toBe(5);
      expect(run.calls).toBe(2);
      expect(run.arrays[1]).toBe(run.arrays[0]);
    });

    // A polyfill installed after the import must work, and the module must
    // not read the global when it loads
    test("should read globalThis.crypto when called, not when imported", () => {
      const receivers: unknown[] = [];
      const polyfill = {
        getRandomValues<A extends ArrayBufferView | null>(array: A): A {
          receivers.push(this);
          (array as unknown as Uint32Array)[0] = 3;
          return array;
        },
      };
      vi.stubGlobal("crypto", polyfill);
      expect(secureRandomInt({ min: 0, max: 9 })).toBe(3);
      expect(receivers).toEqual([polyfill]);
    });

    // A broken polyfill: its error is neither wrapped nor replaced
    test("should let an error of getRandomValues itself out as it is", () => {
      const failure = new TypeError("the polyfill failed");
      vi.stubGlobal("crypto", {
        getRandomValues() {
          throw failure;
        },
      });
      let thrown: unknown;
      try {
        secureRandomInt({ min: 0, max: 9 });
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBe(failure);
    });

    test("should default to the range 0..10", () => {
      expect(draw([0])).toMatchObject({ result: 0, calls: 1 });
      expect(draw([0], {})).toMatchObject({ result: 0, calls: 1 });
      expect(draw([limit32(11) - 1])).toMatchObject({ result: 10, calls: 1 });
      expect(draw([limit32(11) - 1], { min: 5 })).toMatchObject({ result: 10, calls: 1 });
      expect(draw([0], { max: 3 })).toMatchObject({ result: 0, calls: 1 });
    });

    // One draw even then, so the result never depends on the runtime: without
    // crypto it always throws
    test("should return min when min equals max, after one draw", () => {
      expect(draw([MAX_WORD], { min: 7, max: 7 })).toMatchObject({ result: 7, calls: 1 });
      expect(draw([0], { min: MAX_SAFE, max: MAX_SAFE })).toMatchObject({ result: MAX_SAFE, calls: 1 });
      expect(draw([0], { min: -MAX_SAFE, max: -MAX_SAFE })).toMatchObject({ result: -MAX_SAFE, calls: 1 });
    });

    test.each([1, 2, 3, 6, 7, 11, 1000, 2 ** 31 + 1, 3 * 2 ** 30, TWO_32 - 1, TWO_32])(
      "should accept every word below the limit and reject the others, for %o values",
      (n) => {
        const props = { min: 5, max: 5 + n - 1 };
        const limit = limit32(n);
        const first = draw([0], props);
        expect(first).toMatchObject({ result: 5, calls: 1 });
        // One word is enough up to 2^32 values
        expect((first.arrays[0] as Uint32Array).length).toBe(1);
        expect(draw([limit - 1], props)).toMatchObject({ result: 5 + ((limit - 1) % n), calls: 1 });
        if (limit < TWO_32) {
          expect(draw([limit, 4], props)).toMatchObject({ result: 5 + (4 % n), calls: 2 });
          expect(draw([MAX_WORD, 4], props)).toMatchObject({ result: 5 + (4 % n), calls: 2 });
        } else {
          // n is a power of 2: no word is rejected
          expect(draw([MAX_WORD], props)).toMatchObject({ result: 5 + n - 1, calls: 1 });
        }
      }
    );

    test.each([TWO_32 + 1, 2 ** 52 + 1, 3 * 2 ** 51, TWO_53 - 1, TWO_53])(
      "should accept every 53-bit value below the limit and reject the others, for %o values",
      (n) => {
        const min = -(2 ** 52);
        const props = { min, max: min + n - 1 };
        const limit = limit53(n);
        const first = draw(wordsOf(0), props);
        expect(first).toMatchObject({ result: min, calls: 1 });
        expect((first.arrays[0] as Uint32Array).length).toBe(2);
        expect(draw(wordsOf(limit - 1), props)).toMatchObject({
          result: min + ((limit - 1) % n),
          calls: 1,
        });
        if (limit < TWO_53) {
          expect(draw([...wordsOf(limit), ...wordsOf(7)], props)).toMatchObject({ result: min + 7, calls: 2 });
          expect(draw([MAX_WORD, MAX_WORD, ...wordsOf(7)], props)).toMatchObject({ result: min + 7, calls: 2 });
        } else {
          // 2^53 values: no value is rejected
          expect(draw([MAX_WORD, MAX_WORD], props)).toMatchObject({ result: min + n - 1, calls: 1 });
        }
      }
    );

    test("should build the 53-bit value from the top 21 bits of the first word", () => {
      const props = { min: 0, max: MAX_SAFE };
      expect(draw([2 ** 11 - 1, 0], props).result).toBe(0);
      expect(draw([2 ** 11, 0], props).result).toBe(TWO_32);
      expect(draw([0, MAX_WORD], props).result).toBe(TWO_32 - 1);
      expect(draw([MAX_WORD, MAX_WORD], props).result).toBe(MAX_SAFE);
    });

    test.each<readonly [string, math.SecureRandomIntProps]>([
      ["6 values", { min: 1, max: 6 }],
      ["3 * 2^51 values", { min: 0, max: 3 * 2 ** 51 - 1 }],
    ])("should throw an Error after 64 rejected draws (%s)", (_label, props) => {
      const run = withCrypto([MAX_WORD], () =>
        expectError(() => secureRandomInt(props), Error, EXHAUSTED_ERROR)
      );
      expect(run.calls).toBe(64);
    });

    test("should never return -0", () => {
      // toBe uses Object.is, so -0 would not match 0
      expect(draw([0], { min: -0, max: -0 }).result).toBe(0);
      expect(draw([0], { min: -0, max: 0 }).result).toBe(0);
      expect(draw([0], { min: 0, max: -0 }).result).toBe(0);
      expect(draw([0], { max: -0 }).result).toBe(0);
    });
  });

  describe("props", () => {
    test("should accept no props, undefined and an empty object", () => {
      expect(withCrypto([0], () => secureRandomInt()).result).toBe(0);
      expect(withCrypto([0], () => secureRandomInt(undefined)).result).toBe(0);
      expect(withCrypto([0], () => secureRandomInt({})).result).toBe(0);
    });

    test("should accept props without a prototype", () => {
      const props = Object.assign(Object.create(null), { min: 3, max: 3 });
      expect(withCrypto([0], () => secureRandomInt(props)).result).toBe(3);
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
      expect(withCrypto([0], () => secureRandomInt(new Range())).result).toBe(4);
    });

    // Invalid input is a TypeError or RangeError, never the Error of the
    // runtime, and it does not draw
    test("should check the props before it uses crypto", () => {
      const run = withCrypto([0], () =>
        expectError(() => callSecureRandomInt({ min: 2.5 }), RangeError, MIN_ERROR)
      );
      expect(run.calls).toBe(0);

      vi.stubGlobal("crypto", undefined);
      expectError(() => callSecureRandomInt({ min: 2.5 }), RangeError, MIN_ERROR);
      expectError(() => callSecureRandomInt(null), TypeError, PROPS_ERROR);
    });
  });

  describe("runtime", () => {
    test.each<readonly [string, unknown]>([
      ["undefined", undefined],
      ["null", null],
      ["an object without getRandomValues", {}],
      ["an object whose getRandomValues is not a function", { getRandomValues: 1 }],
    ])("should throw an Error if globalThis.crypto is %s", (_label, value) => {
      vi.stubGlobal("crypto", value);
      expectError(() => secureRandomInt(), Error, RUNTIME_ERROR);
      expectError(() => secureRandomInt({ min: 7, max: 7 }), Error, RUNTIME_ERROR);
    });

    test("should get its crypto back after a test replaced it", () => {
      expect(typeof globalThis.crypto?.getRandomValues).toBe("function");
    });
  });

  // Without the rejection, value % n would make some results more likely.
  // With n = 3 * 2^30 (one 32-bit word) or 3 * 2^51 (53 bits), it would put
  // half of the results in the lowest third of the range instead of a third
  describe("uniformity", () => {
    const SEED = 20261130;
    // Chi-square limit for p = 10^-6 with 5 degrees of freedom
    const CHI_SQUARE_LIMIT = 35.89;

    function chiSquare(counts: readonly number[]): number {
      const total = counts.reduce((sum, count) => sum + count, 0);
      const expected = total / counts.length;
      return counts.reduce((sum, count) => sum + (count - expected) ** 2 / expected, 0);
    }

    function dieCounts(draws: number): number[] {
      const counts = [0, 0, 0, 0, 0, 0];
      for (let i = 0; i < draws; i++) {
        const face = secureRandomInt({ min: 1, max: 6 });
        counts[face - 1] = (counts[face - 1] ?? 0) + 1;
      }
      return counts;
    }

    // The share of 10,000 results of 0..n - 1 below n / 3
    function lowestThird(n: number): number {
      let below = 0;
      for (let i = 0; i < 10_000; i++) {
        if (secureRandomInt({ min: 0, max: n - 1 }) < n / 3) below++;
      }
      return below / 10_000;
    }

    // A seeded generator gives the same words on every run: these tests
    // cannot fail by chance
    describe("with a seeded generator", () => {
      test("should roll every face of a die about as often (chi-square)", () => {
        const counts = withSeededCrypto(SEED, () => dieCounts(60_000));
        expect(chiSquare(counts)).toBeLessThan(CHI_SQUARE_LIMIT);
      });

      test.each([3 * 2 ** 30, 3 * 2 ** 51])(
        "should put a third of the results in the lowest third, for %o values",
        (n) => {
          const share = withSeededCrypto(SEED, () => lowestThird(n));
          expect(Math.abs(share - 1 / 3)).toBeLessThan(1 / 12);
        }
      );
    });

    // With the real crypto, a share outside 1/3 ± 1/12 is a 17.7-sigma event,
    // and a die face missing from 600 rolls has a probability of 2e-47
    describe("with the real crypto", () => {
      test.each([3 * 2 ** 30, 3 * 2 ** 51])(
        "should put a third of the results in the lowest third, for %o values",
        (n) => {
          expect(Math.abs(lowestThird(n) - 1 / 3)).toBeLessThan(1 / 12);
        }
      );

      test("should roll every face of a die", () => {
        expect(dieCounts(600).every((count) => count > 0)).toBe(true);
      });

      test.each<readonly [string, math.SecureRandomIntProps]>([
        ["a die", { min: 1, max: 6 }],
        ["the negative safe integers", { min: -MAX_SAFE, max: 0 }],
        ["the non-negative safe integers", { min: 0, max: MAX_SAFE }],
        ["more than 2^32 values", { min: 0, max: TWO_32 }],
      ])("should stay in range for %s", (_label, props) => {
        const outside: number[] = [];
        for (let i = 0; i < 1000; i++) {
          const result = secureRandomInt(props);
          if (!Number.isSafeInteger(result) || result < (props.min ?? 0) || result > (props.max ?? 10)) {
            outside.push(result);
          }
        }
        expect(outside).toEqual([]);
      });
    });
  });
});
