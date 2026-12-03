/**
 * The median of a non-empty array of finite numbers: the middle value in
 * numeric order or, for an even length, the exact midpoint of the two middle
 * values, rounded once (ties to even). Never -0, and it never overflows. The
 * values must already be validated, and the array is not changed.
 */
export function exactMedian(values: readonly number[]): number {
  // A Float64Array copy sorts numerically (-0 before 0) and leaves the input
  // unchanged
  const sorted = Float64Array.from(values).sort();
  const middle = Math.floor(sorted.length / 2);
  let result = sorted[middle]!;

  if (sorted.length % 2 === 0) {
    const below = sorted[middle - 1]!;
    // (a + b) / 2 rounds once. When a + b overflows, both are huge and of the
    // same sign, so halving each is exact and a / 2 + b / 2 rounds once too.
    result = (below + result) / 2;
    if (!Number.isFinite(result)) result = below / 2 + sorted[middle]! / 2;
  }

  return result === 0 ? 0 : result;
}
