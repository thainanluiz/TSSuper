import { vi } from "vitest";
import { seeded } from "./seeded";

/** Largest value of a 32-bit word: every bit set. */
export const MAX_WORD = 2 ** 32 - 1;

/** What a run under {@link withCrypto} saw. */
export type CryptoRun<T> = {
  /** What `fn` returned. */
  result: T;
  /** How many times getRandomValues was called. */
  calls: number;
  /** The `this` of each call. */
  receivers: unknown[];
  /** The array passed to each call. */
  arrays: unknown[];
};

/**
 * Run `fn` with globalThis.crypto.getRandomValues filling each 32-bit word
 * with `words` in order (the last one repeats), then put the real one back
 * before returning or rethrowing. Past `limit` calls the mock throws, so an
 * endless retry loop fails instead of hanging. Returns what `fn` returned and
 * what each call received.
 */
export function withCrypto<T>(
  words: readonly number[],
  fn: () => T,
  limit = 1000
): CryptoRun<T> {
  let used = 0;
  const receivers: unknown[] = [];
  const arrays: unknown[] = [];
  const spy = vi
    .spyOn(globalThis.crypto, "getRandomValues")
    .mockImplementation(function <A extends ArrayBufferView | null>(this: unknown, array: A): A {
      if (receivers.length >= limit) {
        throw new Error(`crypto.getRandomValues was called more than ${limit} times`);
      }
      receivers.push(this);
      arrays.push(array);
      const view = array as unknown as Uint32Array;
      for (let i = 0; i < view.length; i++) {
        view[i] = words[Math.min(used, words.length - 1)] ?? 0;
        used++;
      }
      return array;
    });

  try {
    const result = fn();
    return { result, calls: receivers.length, receivers, arrays };
  } finally {
    spy.mockRestore();
  }
}

/**
 * Run `fn` with globalThis.crypto.getRandomValues filled by a seeded
 * generator: the words look random, but the same seed always gives the same
 * ones, so a statistical test cannot pass on one run and fail on the next.
 */
export function withSeededCrypto<T>(seed: number, fn: () => T): T {
  const next = seeded(seed);
  const spy = vi
    .spyOn(globalThis.crypto, "getRandomValues")
    .mockImplementation(function <A extends ArrayBufferView | null>(array: A): A {
      const view = array as unknown as Uint32Array;
      for (let i = 0; i < view.length; i++) view[i] = next();
      return array;
    });

  try {
    return fn();
  } finally {
    spy.mockRestore();
  }
}
