/**
 * Type tests. They are checked by `npm run typecheck`, not run by the test
 * runner: a failing assertion is a compile error.
 */
import type { delay } from "../helpers/subject";
import type { Equal, Expect } from "../helpers/types";

// The repeater reads what the callback returns (a promise is awaited), so the
// return type is `unknown`. With `() => void`, every call site would still
// compile, but the signature would hide that async callbacks are supported,
// and lint rules such as no-misused-promises would flag them.
export type CallbackReturnsUnknown = Expect<
  Equal<ReturnType<delay.FixedRepeaterProps["callback"]>, unknown>
>;
