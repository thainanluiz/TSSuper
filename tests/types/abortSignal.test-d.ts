/**
 * Type tests of signal and sleep. They are checked by `npm run typecheck`
 * (with the DOM and the Node.js typings), not run by the test runner: a
 * failing assertion is a compile error. environments.test.ts checks the same API
 * without the DOM, without Node.js, and with exactOptionalPropertyTypes.
 */
import { delay } from "../helpers/subject";
import type { Equal, Expect } from "../helpers/types";

declare const ms: number;
declare const flag: boolean;
declare const maybeSignal: delay.AbortSignalLike | undefined;

const controller = new AbortController();

// A real AbortSignal fits AbortSignalLike, however it was made
export const fromController: delay.AbortSignalLike = controller.signal;
export const fromTimeout: delay.AbortSignalLike = AbortSignal.timeout(1000);
export const fromAbort: delay.AbortSignalLike = AbortSignal.abort();

// So does a minimal object without reason, like a polyfill
export const minimal: delay.AbortSignalLike = {
  aborted: false,
  addEventListener() {},
  removeEventListener() {},
};

// The interface has these members and no other, so a polyfill needs no more
export type Members = Expect<
  Equal<keyof delay.AbortSignalLike, "aborted" | "reason" | "addEventListener" | "removeEventListener">
>;
export type ReasonIsUnknown = Expect<Equal<delay.AbortSignalLike["reason"], unknown>>;

// Every signal prop has the same type
export type SignalTypes = [
  Expect<Equal<delay.SleepOptions["signal"], delay.AbortSignalLike | undefined>>,
  Expect<Equal<delay.FixedDelayProps["signal"], delay.AbortSignalLike | undefined>>,
  Expect<Equal<delay.FixedRepeaterProps["signal"], delay.AbortSignalLike | undefined>>,
];

// Never called: it only makes the compiler pick the overload of each call
export function promises() {
  return {
    sleep: delay.sleep(ms),
    sleepEmptyOptions: delay.sleep(ms, {}),
    sleepSignal: delay.sleep(ms, { signal: controller.signal }),
    sleepForwarded: delay.sleep(ms, { signal: maybeSignal }),
    delayTrue: delay.fixedDelay({ ms, returnElapsed: true, signal: controller.signal }).promise,
    delayOmitted: delay.fixedDelay({ ms, signal: controller.signal }).promise,
    delayFalse: delay.fixedDelay({ ms, returnElapsed: false, signal: maybeSignal }).promise,
    delayBoolean: delay.fixedDelay({ ms, returnElapsed: flag, signal: controller.signal }).promise,
    repeater: delay.fixedRepeater({ callback() {}, ms, times: 2, signal: controller.signal }).promise,
  };
}

type Promises = ReturnType<typeof promises>;

// sleep resolves with nothing
export type SleepGivesVoid = [
  Expect<Equal<Promises["sleep"], Promise<void>>>,
  Expect<Equal<Promises["sleepEmptyOptions"], Promise<void>>>,
  Expect<Equal<Promises["sleepSignal"], Promise<void>>>,
  Expect<Equal<Promises["sleepForwarded"], Promise<void>>>,
];

// A signal does not change the fixedDelay overloads
export type DelayOverloads = [
  Expect<Equal<Promises["delayTrue"], Promise<number>>>,
  Expect<Equal<Promises["delayOmitted"], Promise<void>>>,
  Expect<Equal<Promises["delayFalse"], Promise<void>>>,
  Expect<Equal<Promises["delayBoolean"], Promise<number | void>>>,
];

export type RepeaterGivesCount = Expect<Equal<Promises["repeater"], Promise<number>>>;

export function mistakes() {
  // @ts-expect-error the controller is not a signal: pass controller.signal
  delay.fixedDelay({ ms, signal: controller });
  // @ts-expect-error an EventTarget has no aborted
  delay.fixedDelay({ ms, signal: new EventTarget() });
  // @ts-expect-error the controller is not a signal
  delay.fixedRepeater({ callback() {}, ms, times: 2, signal: controller });
  // @ts-expect-error the controller is not a signal
  delay.sleep(ms, { signal: controller });
  // @ts-expect-error ms is the first argument, not a prop
  delay.sleep({ ms });
  // @ts-expect-error ms is required
  delay.sleep();
  // @ts-expect-error sleep has no breakAt: that is fixedDelay
  delay.sleep(ms, { breakAt: 10 });
  // @ts-expect-error options must be an object
  delay.sleep(ms, controller.signal);
}
