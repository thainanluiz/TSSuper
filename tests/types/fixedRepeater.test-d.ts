/**
 * Type tests. They are checked by `npm run typecheck`, not run by Jest: a
 * failing assertion is a compile error.
 */
import type { delay } from "../helpers/subject";

/** True only when A and B are exactly the same type, not just assignable. */
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;

/** Fails type checking unless T is true. */
type Expect<T extends true> = T;

// The repeater reads what the callback returns (a promise is awaited), so the
// return type is `unknown`. With `() => void`, every call site would still
// compile, but the signature would hide that async callbacks are supported,
// and lint rules such as no-misused-promises would flag them.
export type CallbackReturnsUnknown = Expect<
  Equal<ReturnType<delay.FixedRepeaterProps["callback"]>, unknown>
>;
