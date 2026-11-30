const TWO_POW_21 = 2 ** 21;
const TWO_POW_32 = 2 ** 32;
const TWO_POW_53 = 2 ** 53;

/**
 * Most 53-bit draws to try before giving up, so a broken or constant
 * Math.random cannot loop forever.
 */
const MAX_ATTEMPTS = 64;

/**
 * Pick a random integer from 0 to n - 1. `n` must be an integer from 1 to
 * 2^53.
 *
 * Up to 2^32 values: one Math.random call, `floor(Math.random() * n)`, with a
 * bias of at most n / 2^52 (below one in a million). Above that: rejection
 * sampling over a 53-bit integer built from two calls per draw, so every value
 * is equally likely.
 */
export function randomIndex(n: number): number {
  // Up to 2^32 values, a single draw scaled to n is uniform in practice: the
  // bias is at most n / 2^52 (below 1e-6), and the result is the same as
  // before for every Math.random value. No shortcut for n = 1: it still
  // makes one call, so the sequence of Math.random calls stays predictable.
  if (n <= TWO_POW_32) return Math.floor(Math.random() * n);

  // Above that, one draw does not have enough bits: build a uniform 53-bit
  // integer from the top bits of two draws (21 + 32 bits) and reject the
  // uneven tail, every value at or above limit, the largest multiple of n
  // not exceeding 2^53. The values below limit split evenly into n groups,
  // so every result is equally likely. Every intermediate value is an
  // integer up to 2^53, so all the arithmetic is exact.
  const limit = TWO_POW_53 - (TWO_POW_53 % n);
  let value = 0;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    value =
      Math.floor(Math.random() * TWO_POW_21) * TWO_POW_32 +
      Math.floor(Math.random() * TWO_POW_32);
    if (value < limit) break;
  }

  // Without a break, all 64 draws were rejected, which a working Math.random
  // does with probability below 2^-64: the last draw is used, slightly biased
  // but in range, instead of looping forever
  return value % n;
}
