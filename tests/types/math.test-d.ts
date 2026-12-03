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

declare const maybePlaces: number | undefined;
declare const roundOptions: math.RoundOptions;

// decimalPlaces is optional (0 by default), and may also be undefined
export type RoundOptionsShape = Expect<
  Equal<math.RoundOptions, { decimalPlaces?: number | undefined }>
>;

// The value comes first, the decimal places go in the optional options
export type RoundSignature = Expect<
  Equal<typeof math.round, (value: number, options?: math.RoundOptions) => number>
>;

// The deprecated formatNumber keeps its signature until it is removed
export type FormatNumberSignature = Expect<
  Equal<typeof math.formatNumber, (props: math.FormatNumberProps) => number>
>;

// Never called: it only makes the compiler check each call
export function roundCalls() {
  return [
    math.round(value),
    math.round(value, undefined),
    math.round(value, {}),
    math.round(value, { decimalPlaces: 2 }),
    math.round(value, { decimalPlaces: maybePlaces }),
    math.round(value, roundOptions),
  ] as const;
}

export type RoundGivesNumber = Expect<Equal<ReturnType<typeof roundCalls>[number], number>>;

export function roundMistakes() {
  // @ts-expect-error the value is required
  math.round();
  // @ts-expect-error the value must be a number
  math.round("1.5");
  // @ts-expect-error decimalPlaces goes in the options, not as an argument
  math.round(value, 2);
  // @ts-expect-error round takes the value, not formatNumber's props
  math.round({ number: value, decimalPlaces: 2 });
  // @ts-expect-error decimalPlaces must be a number
  math.round(value, { decimalPlaces: "2" });
  // @ts-expect-error options must be an object
  math.round(value, null);
  // @ts-expect-error the option is decimalPlaces
  math.round(value, { places: 2 });
}

declare const floatProps: math.RandomFloatProps;

// Both bounds are optional (0 and 1 by default), and may also be undefined
export type RandomFloatPropsShape = Expect<
  Equal<math.RandomFloatProps, { min?: number | undefined; max?: number | undefined }>
>;

// The props are optional, like those of randomInt
export type RandomFloatSignature = Expect<
  Equal<typeof math.randomFloat, (props?: math.RandomFloatProps) => number>
>;

// Never called: it only makes the compiler check each call
export function randomFloatCalls() {
  return [
    math.randomFloat(),
    math.randomFloat(undefined),
    math.randomFloat({}),
    math.randomFloat({ min: 1 }),
    math.randomFloat({ max: 10 }),
    math.randomFloat({ min: -1, max: 1 }),
    math.randomFloat({ min: maybeBound, max: maybeBound }),
    math.randomFloat(floatProps),
  ] as const;
}

export type RandomFloatGivesNumber = Expect<
  Equal<ReturnType<typeof randomFloatCalls>[number], number>
>;

export function randomFloatMistakes() {
  // @ts-expect-error the bounds go in the props, not as arguments
  math.randomFloat(0, 1);
  // @ts-expect-error a bound must be a number
  math.randomFloat({ min: "0" });
  // @ts-expect-error props must be an object
  math.randomFloat(null);
  // @ts-expect-error the bounds are min and max
  math.randomFloat({ from: 0, to: 1 });
}

declare const intProps: math.RandomIntProps;
declare const secureProps: math.SecureRandomIntProps;

// The bounds of the random integers are optional (0 and 10 by default), and
// may also be undefined. Without exactOptionalPropertyTypes (this project's
// setting) an optional field accepts undefined anyway, so
// environments.test.ts checks that part with the option on
export type RandomIntPropsShape = Expect<
  Equal<math.RandomIntProps, { min?: number | undefined; max?: number | undefined }>
>;
export type SecureRandomIntPropsShape = Expect<
  Equal<math.SecureRandomIntProps, { min?: number | undefined; max?: number | undefined }>
>;

// The props are optional, like those of randomInt
export type SecureRandomIntSignature = Expect<
  Equal<typeof math.secureRandomInt, (props?: math.SecureRandomIntProps) => number>
>;

// Never called: it only makes the compiler check each call
export function secureRandomIntCalls() {
  return [
    math.secureRandomInt(),
    math.secureRandomInt(undefined),
    math.secureRandomInt({}),
    math.secureRandomInt({ min: 1 }),
    math.secureRandomInt({ max: 6 }),
    math.secureRandomInt({ min: 100000, max: 999999 }),
    math.secureRandomInt({ min: maybeBound, max: maybeBound }),
    math.secureRandomInt(secureProps),
    // The same bounds fit both functions
    math.secureRandomInt(intProps),
    math.randomInt(secureProps),
  ] as const;
}

export type SecureRandomIntGivesNumber = Expect<
  Equal<ReturnType<typeof secureRandomIntCalls>[number], number>
>;

export function secureRandomIntMistakes() {
  // @ts-expect-error the bounds go in the props, not as arguments
  math.secureRandomInt(1, 6);
  // @ts-expect-error a bound must be a number
  math.secureRandomInt({ min: "1" });
  // @ts-expect-error props must be an object
  math.secureRandomInt(null);
  // @ts-expect-error there is no secure option: the function is the choice
  math.randomInt({ min: 1, max: 6, secure: true });
}

declare const numbers: number[];
declare const readonlyNumbers: readonly number[];

// sum takes the array itself, and promises not to change it
export type SumSignature = Expect<Equal<typeof math.sum, (values: readonly number[]) => number>>;

// Never called: it only makes the compiler check each call
export function sumCalls() {
  return [
    math.sum([]),
    math.sum([1, 2, 3]),
    math.sum(numbers),
    math.sum(readonlyNumbers),
    math.sum([0.1, 0.2, 0.3] as const),
  ] as const;
}

export type SumGivesNumber = Expect<Equal<ReturnType<typeof sumCalls>[number], number>>;

export function sumMistakes() {
  // @ts-expect-error only arrays: spread a typed array first
  math.sum(new Float64Array(2));
  // @ts-expect-error only arrays: spread a Set first
  math.sum(new Set([1, 2]));
  // @ts-expect-error every element must be a number
  math.sum([1, "2"] as (number | string)[]);
  // @ts-expect-error the values are required
  math.sum();
  // @ts-expect-error the values go in one array
  math.sum(1, 2);
  // @ts-expect-error sum takes the array, not props
  math.sum({ values: [1, 2] });
}

// mean and median take the array itself too, and promise not to change it
export type StatisticsSignatures = [
  Expect<Equal<typeof math.mean, (values: readonly number[]) => number>>,
  Expect<Equal<typeof math.median, (values: readonly number[]) => number>>,
];

// Never called: it only makes the compiler check each call
export function statisticsCalls() {
  return [
    math.mean([1, 2, 3]),
    math.mean(numbers),
    math.mean(readonlyNumbers),
    math.mean([0.1, 0.2, 0.3] as const),
    math.median([10, 9, 1]),
    math.median(numbers),
    math.median(readonlyNumbers),
    math.median([10, 9, 1] as const),
  ] as const;
}

export type StatisticsGiveNumber = Expect<Equal<ReturnType<typeof statisticsCalls>[number], number>>;

export function statisticsMistakes() {
  // @ts-expect-error only arrays: spread a typed array first
  math.mean(new Float64Array(2));
  // @ts-expect-error only arrays: spread a Set first
  math.median(new Set([1, 2]));
  // @ts-expect-error every element must be a number
  math.mean([1, "2"] as (number | string)[]);
  // @ts-expect-error every element must be a number
  math.median(["3"]);
  // @ts-expect-error the values are required
  math.median();
  // @ts-expect-error the values go in one array
  math.mean(1, 2);
}

// The binary forms that replace sum, mean and median in 0.3.0 take the array
// in the same way
export type BinarySignatures = [
  Expect<Equal<typeof math.sumBinary, (values: readonly number[]) => number>>,
  Expect<Equal<typeof math.meanBinary, (values: readonly number[]) => number>>,
  Expect<Equal<typeof math.medianBinary, (values: readonly number[]) => number>>,
];

// Never called: it only makes the compiler check each call
export function binaryCalls() {
  return [
    math.sumBinary([0.1, 0.2] as const),
    math.sumBinary(readonlyNumbers),
    math.meanBinary(numbers),
    math.medianBinary([10, 9, 1]),
  ] as const;
}

export type BinaryGiveNumber = Expect<Equal<ReturnType<typeof binaryCalls>[number], number>>;

export function binaryMistakes() {
  // @ts-expect-error only arrays: spread a Set first
  math.sumBinary(new Set([1, 2]));
  // @ts-expect-error every element must be a number
  math.meanBinary([1, "2"] as (number | string)[]);
  // @ts-expect-error the values go in one array
  math.medianBinary(1, 2);
}

// The decimal forms take the array in the same way
export type DecimalSignatures = [
  Expect<Equal<typeof math.sumDecimal, (values: readonly number[]) => number>>,
  Expect<Equal<typeof math.meanDecimal, (values: readonly number[]) => number>>,
  Expect<Equal<typeof math.medianDecimal, (values: readonly number[]) => number>>,
];

// Never called: it only makes the compiler check each call
export function decimalCalls() {
  return [
    math.sumDecimal([0.1, 0.2] as const),
    math.sumDecimal(readonlyNumbers),
    math.meanDecimal(numbers),
    math.meanDecimal([19.99, 5.01, 0.1]),
    math.medianDecimal([0.1, 0.2] as const),
    math.medianDecimal(readonlyNumbers),
  ] as const;
}

export type DecimalGiveNumber = Expect<Equal<ReturnType<typeof decimalCalls>[number], number>>;

export function decimalMistakes() {
  // @ts-expect-error only arrays: spread a Set first
  math.sumDecimal(new Set([0.1, 0.2]));
  // @ts-expect-error every element must be a number, not its text
  math.meanDecimal(["0.1", "0.2"]);
  // @ts-expect-error the values go in one array
  math.sumDecimal(0.1, 0.2);
  // @ts-expect-error only arrays: spread a Set first
  math.medianDecimal(new Set([0.1, 0.2]));
}
