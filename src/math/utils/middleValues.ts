/**
 * The two middle values of a non-empty array of finite numbers in numeric
 * order, `[below, above]`: the same value twice for an odd length. They are
 * read from a sorted copy, so the array is not changed. The values must
 * already be validated.
 */
export function middleValues(values: readonly number[]): [number, number] {
  // A Float64Array copy sorts numerically (-0 before 0) and leaves the input
  // unchanged
  const sorted = Float64Array.from(values).sort();
  const above = Math.floor(sorted.length / 2);
  const below = sorted.length % 2 === 0 ? above - 1 : above;
  return [sorted[below]!, sorted[above]!];
}
