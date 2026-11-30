/** Largest value Math.random() can return (the double just below 1). */
export const MAX_RANDOM = 1 - Number.EPSILON / 2;

/**
 * Run `fn` with Math.random returning `values` in order (the last one
 * repeats), then put the real Math.random back before returning or
 * rethrowing. The mock lives only during `fn` because Jest itself calls
 * Math.random while it prints a failure (to sort source maps). Past `limit`
 * calls the mock throws, so an endless retry loop fails instead of hanging.
 * Returns what `fn` returned and how many times it called Math.random.
 */
export function withRandom<T>(
  values: readonly number[],
  fn: () => T,
  limit = 1000
): { result: T; calls: number } {
  let calls = 0;
  const spy = jest.spyOn(Math, "random").mockImplementation(() => {
    calls++;
    if (calls > limit) {
      throw new Error(`Math.random was called more than ${limit} times`);
    }
    return values[Math.min(calls, values.length) - 1] ?? NaN;
  });

  try {
    const result = fn();
    return { result, calls };
  } finally {
    spy.mockRestore();
  }
}
