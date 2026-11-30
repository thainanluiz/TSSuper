/**
 * Helpers for the type tests (`tests/types/*.test-d.ts`). Those files are
 * checked by `npm run typecheck` and not run by the test runner: a failing
 * assertion is a compile error.
 */

/** True only when A and B are exactly the same type, not just assignable. */
export type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;

/** Fails type checking unless T is true. */
export type Expect<T extends true> = T;
