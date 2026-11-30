// 2 ** 32 and 2 ** 53, written out. Bundlers drop an unused top-level constant
// only when it is a plain literal: one built with an operator, such as
// 2 ** 32, stays in the bundle of an app that imports only another function of
// this module.
const TWO_POW_32 = 4294967296;
const TWO_POW_53 = 9007199254740992;

/**
 * Most draws to try before giving up, so a broken or replaced generator
 * cannot loop forever. Each draw is rejected with probability below 1/2, so a
 * working generator needs all 64 with probability below 2^-64.
 */
const MAX_ATTEMPTS = 64;

/**
 * The part of the Web Crypto API that secureRandomInt uses. It is declared
 * here instead of in src/globals.d.ts because some runtimes lack it (React
 * Native without a polyfill, for example), and the function must then throw a
 * clear error instead of a ReferenceError.
 */
type CryptoLike = { getRandomValues(array: Uint32Array): unknown };

/**
 * Read `crypto` from `globalThis` on each call, never on import: a bundler
 * can't drop a module with a top-level read of a global (it may be a getter),
 * and a polyfill installed after the import is still found.
 */
function getCrypto(): CryptoLike {
  const crypto = (globalThis as { crypto?: { getRandomValues?: unknown } | null }).crypto;
  if (
    typeof crypto !== "object" ||
    crypto === null ||
    typeof crypto.getRandomValues !== "function"
  ) {
    throw new Error("crypto.getRandomValues is not available in this runtime");
  }
  return crypto as CryptoLike;
}

/**
 * Pick a uniformly random integer from 0 to n - 1 with
 * `crypto.getRandomValues()` and rejection sampling. `n` must be an integer
 * from 1 to 2^53.
 *
 * Up to 2^32 values, each draw is one 32-bit word. Above that, it is a 53-bit
 * integer built from two words: the top 21 bits of the first and all 32 of
 * the second. Draws at or above `limit`, the largest multiple of n not above
 * the number of possible draws, are rejected: the draws below it split evenly
 * into n groups, so every result is equally likely. All the arithmetic is on
 * integers up to 2^53, so it is exact.
 */
export function secureRandomIndex(n: number): number {
  const crypto = getCrypto();
  const wide = n > TWO_POW_32;
  // The same array is filled again on each draw
  const words = new Uint32Array(wide ? 2 : 1);
  const limit = wide
    ? TWO_POW_53 - (TWO_POW_53 % n)
    : TWO_POW_32 - (TWO_POW_32 % n);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    // Called as a method: some runtimes (Bun, browsers) need crypto as `this`
    crypto.getRandomValues(words);
    const value = wide
      ? (words[0]! >>> 11) * TWO_POW_32 + words[1]!
      : words[0]!;
    if (value < limit) return value % n;
  }

  // Unlike randomIndex, never fall back to a biased value: a secure function
  // fails loudly when its generator is broken
  throw new Error(
    `crypto.getRandomValues did not return a usable value in ${MAX_ATTEMPTS} draws`
  );
}
