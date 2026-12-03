import { middleValues } from "./middleValues";

/**
 * The median of a non-empty array of finite numbers: the middle value in
 * numeric order or, for an even length, the exact midpoint of the two middle
 * values, rounded once (ties to even). Never -0, and it never overflows. The
 * values must already be validated, and the array is not changed.
 */
export function exactMedian(values: readonly number[]): number {
  const [below, above] = middleValues(values);

  // (a + b) / 2 rounds once, and gives a itself when both are the same value
  // (an odd length): doubling and halving are exact. When a + b overflows,
  // both are huge and of the same sign, so halving each is exact and
  // a / 2 + b / 2 rounds once too.
  let result = (below + above) / 2;
  if (!Number.isFinite(result)) result = below / 2 + above / 2;

  return result === 0 ? 0 : result;
}
