/**
 * Type tests. They are checked by `npm run typecheck`, not run by the test
 * runner: a failing assertion is a compile error.
 */
import { delay } from "../helpers/subject";
import type { Equal, Expect } from "../helpers/types";

declare const ms: number;
declare const flag: boolean;
declare const props: delay.FixedDelayProps;

// Never called: it only makes the compiler pick the overload of each call
export function promises() {
  return {
    returnElapsedTrue: delay.fixedDelay({ ms, returnElapsed: true }).promise,
    returnElapsedFalse: delay.fixedDelay({ ms, returnElapsed: false }).promise,
    returnElapsedOmitted: delay.fixedDelay({ ms }).promise,
    returnElapsedUndefined: delay.fixedDelay({ ms, returnElapsed: undefined })
      .promise,
    returnElapsedBoolean: delay.fixedDelay({ ms, returnElapsed: flag }).promise,
    propsValue: delay.fixedDelay(props).promise,
  };
}

type Promises = ReturnType<typeof promises>;

// returnElapsed: true resolves with the elapsed time in milliseconds
export type TrueGivesNumber = Expect<
  Equal<Promises["returnElapsedTrue"], Promise<number>>
>;

// false, omitted or undefined resolves with nothing
export type FalseGivesVoid = Expect<
  Equal<Promises["returnElapsedFalse"], Promise<void>>
>;
export type OmittedGivesVoid = Expect<
  Equal<Promises["returnElapsedOmitted"], Promise<void>>
>;
export type UndefinedGivesVoid = Expect<
  Equal<Promises["returnElapsedUndefined"], Promise<void>>
>;

// A boolean known only at run time, directly or through a FixedDelayProps
// value, can give either
export type BooleanGivesEither = Expect<
  Equal<Promises["returnElapsedBoolean"], Promise<number | void>>
>;
export type PropsValueGivesEither = Expect<
  Equal<Promises["propsValue"], Promise<number | void>>
>;
