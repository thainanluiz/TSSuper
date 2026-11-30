/**
 * Type tests of the math functions. They are checked by `npm run typecheck`,
 * not run by the test runner: a failing assertion is a compile error.
 * environments.test.ts checks, with exactOptionalPropertyTypes, that an
 * optional field also takes a value that may be undefined.
 */
import { math } from "../helpers/subject";
import type { Equal, Expect } from "../helpers/types";

declare const value: number;
declare const maybeBound: number | undefined;
declare const options: math.ClampOptions;

// Both bounds are optional, and an omitted bound may also be undefined
export type ClampOptionsShape = Expect<
  Equal<math.ClampOptions, { min?: number | undefined; max?: number | undefined }>
>;

// The value comes first, the bounds go in the optional options
export type ClampSignature = Expect<
  Equal<typeof math.clamp, (value: number, options?: math.ClampOptions) => number>
>;

// Never called: it only makes the compiler check each call
export function calls() {
  return [
    math.clamp(value),
    math.clamp(value, undefined),
    math.clamp(value, {}),
    math.clamp(value, { min: 0 }),
    math.clamp(value, { max: 10 }),
    math.clamp(value, { min: 0, max: 10 }),
    math.clamp(value, { min: maybeBound, max: maybeBound }),
    math.clamp(value, options),
  ] as const;
}

export type ClampGivesNumber = Expect<Equal<ReturnType<typeof calls>[number], number>>;

export function mistakes() {
  // @ts-expect-error the value is required
  math.clamp();
  // @ts-expect-error the value must be a number
  math.clamp("1");
  // @ts-expect-error the bounds go in the options, not as arguments
  math.clamp(value, 0, 10);
  // @ts-expect-error the value is the first argument, not an option
  math.clamp({ value, min: 0, max: 10 });
  // @ts-expect-error a bound must be a number
  math.clamp(value, { min: "0" });
  // @ts-expect-error options must be an object
  math.clamp(value, null);
  // @ts-expect-error clamp has no decimalPlaces
  math.clamp(value, { max: 10, decimalPlaces: 2 });
}
