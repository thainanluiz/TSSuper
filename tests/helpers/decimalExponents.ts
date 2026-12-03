/**
 * Input for the exponents of the exact decimal sum. The sum of sumDecimal,
 * meanDecimal and the midpoint of medianDecimal keeps one partial sum per
 * exponent of the last digit of what it adds, from -324 (the 5 of 5e-324) to
 * 308 (the 1 of 1e308), and only the ones its values use should cost work.
 *
 * - VALUES puts a last digit at every exponent a double prints with: -324 to
 *   0, and 5 to 308. An integer below 1e21 prints in full, so its last digit
 *   is at 0; from 1e21 up, at most 16 digits follow the point, so the last
 *   one is at 21 - 16 = 5 or above. Half have one digit, half have 17, the
 *   most a double prints.
 * - exponentArrays puts each value alone and with the rest cancelled: at the
 *   top of the scale, at the bottom, at another exponent, or at its own, so
 *   the rounding of the result can't hide a lost or repeated exponent.
 * - PAST_SAFE goes past Number.MAX_SAFE_INTEGER within one exponent, where a
 *   partial sum must move to a bigint, and comes back.
 * - bigintConversions counts that work instead of timing it.
 */
import { vi } from "vitest";
import { MAX, MIN } from "./statistics";

const MAX_SAFE = Number.MAX_SAFE_INTEGER;

/** 5e-324, 1e-323, ..., 1e308, and 1.2345678901234567e-323 to e308. */
export const VALUES: readonly number[] = [
  MIN,
  ...Array.from({ length: 632 }, (_, i) => Number(`1e${i - 323}`)),
  ...Array.from({ length: 632 }, (_, i) => Number(`1.2345678901234567e${i - 323}`)),
];

/** Each value of VALUES in arrays whose exact decimal sum is `sum`. */
export function exponentArrays(): Array<{ values: number[]; sum: number }> {
  return VALUES.flatMap((x) => [
    { values: [x], sum: x },
    { values: [-x], sum: -x },
    { values: [x, -x], sum: 0 },
    // An exponent used again after it cancelled
    { values: [x, -x, x], sum: x },
    // The top of the scale cancels, the value stays
    { values: [x, 1e308, -1e308], sum: x },
    { values: [1e308, -1e308, x], sum: x },
    // The bottom cancels
    { values: [x, MIN, -MIN], sum: x },
    { values: [MIN, -MIN, x], sum: x },
    // Another exponent cancels
    { values: [0.01, -0.01, x], sum: x },
  ]);
}

/** Each value of VALUES in pairs, for the midpoint of two middle values. */
export function exponentPairs(): number[][] {
  return VALUES.flatMap((x) => [
    [0, x],
    [-x, x],
    [MIN, x],
    [x, -1e308],
  ]);
}

/**
 * A number printed in full with 21 digits: 13 before the last 8 make up
 * nearly 1e13, so about 901 of them take one exponent past MAX_SAFE_INTEGER.
 */
export const BIG = 999_999_999_999_999_900_000;

/** Sums past MAX_SAFE_INTEGER within one exponent, and back, with their exact decimal sum. */
export const PAST_SAFE: ReadonlyArray<readonly [label: string, values: number[], sum: number]> = [
  ["MAX_SAFE_INTEGER + 1 - 1, back below", [MAX_SAFE, 1, -1], MAX_SAFE],
  ["-MAX_SAFE_INTEGER - 1 + 1, back above", [-MAX_SAFE, -1, 1], -MAX_SAFE],
  ["MAX_SAFE_INTEGER + 1 - MAX_SAFE_INTEGER - 1, back to zero", [MAX_SAFE, 1, -MAX_SAFE, -1], 0],
  ["the same and 0.5", [MAX_SAFE, 1, -MAX_SAFE, -1, 0.5], 0.5],
  ["MAX_SAFE_INTEGER + 1 - 1 + 0.5, a tie that goes to the even neighbor", [MAX_SAFE, 1, -1, 0.5], 2 ** 53],
  [`1,000 times ${BIG}`, Array<number>(1000).fill(BIG), 9.999999999999999e23],
  [`1,000 times ${BIG} and 1,000 times its opposite`, [...Array<number>(1000).fill(BIG), ...Array<number>(1000).fill(-BIG)], 0],
  ["the same and 0.5", [...Array<number>(1000).fill(BIG), ...Array<number>(1000).fill(-BIG), 0.5], 0.5],
];

/** Both ends of the scale in one sum, where each one counts, with its exact decimal sum. */
export const BOTH_ENDS: ReadonlyArray<readonly [label: string, values: number[], sum: number]> = [
  ["5e-324 alone", [MIN], MIN],
  ["1e308 alone", [1e308], 1e308],
  ["1e308 - 1e308 + 5e-324", [1e308, -1e308, MIN], MIN],
  ["5e-324 + 1e308 - 1e308", [MIN, 1e308, -1e308], MIN],
  ["5e-324 - 5e-324 + 1e308", [MIN, -MIN, 1e308], 1e308],
  ["MAX - MAX", [MAX, -MAX], 0],
  ["MAX - MAX + 5e-324", [MAX, -MAX, MIN], MIN],
  ["5e-324 - 5e-324 + 5e-324", [MIN, -MIN, MIN], MIN],
  ["1e308 - 1e308 + 1e308", [1e308, -1e308, 1e308], 1e308],
  ["0.1 - 0.1 + 0.1", [0.1, -0.1, 0.1], 0.1],
];

/** 100 prices: 0.25, 1.25, ..., 99.25. */
export const PRICES: readonly number[] = Array.from({ length: 100 }, (_, i) => i + 0.25);

/**
 * How many times `run` calls the global BigInt. The exact decimal sum turns
 * its partial sums into one bigint at the end, so this counts the work of a
 * call without timing it.
 */
export function bigintConversions(run: () => unknown): number {
  const spy = vi.spyOn(globalThis, "BigInt");
  try {
    run();
    return spy.mock.calls.length;
  } finally {
    spy.mockRestore();
  }
}

/** The most conversions a call with values at a few exponents should make. */
export const FEW_CONVERSIONS = 10;
