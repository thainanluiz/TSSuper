/**
 * The signal API and the optional fields of the options must type-check in
 * every environment a user may compile in, not only in this repository's
 * (which has both the DOM and the Node.js typings). Each test compiles a
 * small consumer of `src` with the TypeScript compiler, in strict mode with
 * exactOptionalPropertyTypes, and fails on any error in that consumer.
 */
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, test } from "vitest";

const root = join(__dirname, "..", "..");
const toPosix = (path: string) => path.replace(/\\/g, "/");
const consumerPath = toPosix(join(__dirname, "environment-consumer.ts"));

// Valid in every environment
const COMMON = `
import { async, delay, is, math } from "../../src";

type IsEqual<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

declare const maybeSignal: delay.AbortSignalLike | undefined;
const minimal: delay.AbortSignalLike = { aborted: false, addEventListener() {}, removeEventListener() {} };

// exactOptionalPropertyTypes is on (checked below), and an optional signal
// can still be forwarded as it is
export const forwarded = [
  delay.sleep(100, { signal: maybeSignal }),
  delay.fixedDelay({ ms: 100, signal: maybeSignal }).promise,
  delay.fixedRepeater({ callback() {}, ms: 100, times: 1, signal: maybeSignal }).promise,
];
export const withMinimal = delay.sleep(100, { signal: minimal });

// An optional bound may be undefined too, so it can be forwarded as it is
declare const maybeBound: number | undefined;
export const clamped: number = math.clamp(5, { min: maybeBound, max: maybeBound });
declare const maybePlaces: number | undefined;
export const rounded: number = math.round(1.005, { decimalPlaces: maybePlaces });
export const float: number = math.randomFloat({ min: maybeBound, max: maybeBound });
export const integer: number = math.randomInt({ min: maybeBound, max: maybeBound });
export const secureInteger: number = math.secureRandomInt({ min: maybeBound, max: maybeBound });
export const retried: Promise<number> = async.retry((attempt) => attempt, {
  attempts: maybeBound,
  delay: maybeBound,
  shouldRetry: undefined,
  signal: maybeSignal,
});
export const limited: Promise<number> = async.timeout({ task: () => 1, ms: 100, signal: maybeSignal });
export const mapped: Promise<string[]> = async.mapLimit({
  items: [1, 2],
  callback: (item) => String(item),
  concurrency: 2,
  signal: maybeSignal,
});

// debounce and throttle: every option may be undefined too
export const debounced = async.debounce({
  callback: (value: number) => value,
  ms: 100,
  leading: undefined,
  trailing: undefined,
  maxWait: maybeBound,
  signal: maybeSignal,
});
export const throttled = async.throttle({
  callback: () => {},
  ms: 100,
  leading: undefined,
  trailing: undefined,
  signal: maybeSignal,
});
export const sameShape: async.ThrottledFunction<[number]> = debounced;
const counter = {
  id: 1,
  add: async.debounce({
    callback(this: { id: number }, by: number) {
      return this.id + by;
    },
    ms: 100,
  }),
};
counter.add(1);
const detached = counter.add;
// @ts-expect-error a method taken off its object has no this
detached(1);
const untyped = async.throttle({ callback: (value) => value, ms: 100 });
untyped("anything");
// @ts-expect-error a callback without annotations takes one argument
untyped(1, 2);

// The is module: the guards and assert narrow, and their types need nothing
// of the runtime
export function readConfig(raw: unknown): Record<PropertyKey, unknown> {
  is.assert(is.isPlainObject(raw), () => "config must be an object");
  return raw;
}
export const present: number[] = [1, undefined, 2].filter(is.isDefined);
export const known: string[] = ["a", null, undefined].filter(is.isNonNullable);
export const asList = (value: string | readonly string[]): readonly string[] => (is.isArray(value) ? value : [value]);
export function required(value: string | undefined): string {
  is.assert(value !== undefined, "value is required");
  return value;
}

type Strict = { value?: number };
declare const maybeNumber: number | undefined;
// @ts-expect-error exactOptionalPropertyTypes rejects undefined here
export const control: Strict = { value: maybeNumber };
`;

// Valid where AbortController exists (the DOM or Node.js typings)
const WITH_ABORT_CONTROLLER = `
const controller = new AbortController();
export const real = [
  delay.sleep(100, { signal: controller.signal }),
  delay.fixedDelay({ ms: 100, returnElapsed: true, signal: AbortSignal.timeout(50) }).promise,
  delay.fixedRepeater({ callback() {}, ms: 100, times: 1, signal: controller.signal }).promise,
];
// @ts-expect-error the controller is not a signal
delay.sleep(100, { signal: controller });
// @ts-expect-error an EventTarget has no aborted
delay.sleep(100, { signal: new EventTarget() });

// The signal given to fn is the runtime's AbortSignal, so fetch takes it
export const fetched = async.retry((attempt, signal) => fetch("https://example.com", { signal }));
export const runtimeSignal = async.retry((attempt, signal) => {
  const exact: IsEqual<typeof signal, AbortSignal> = true;
  return exact;
});
// The same for the signal of the timeout's task
export const fetchedInTime = async.timeout({ task: (signal) => fetch("https://example.com", { signal }), ms: 5000 });
// And for the signal of the mapLimit callback
export const fetchedAll = async.mapLimit({
  items: ["https://example.com"],
  callback: (url, index, signal) => fetch(url, { signal }),
  concurrency: 2,
});
export const runtimeCallbackSignal = async.mapLimit({
  items: [1],
  callback: (item, index, signal) => {
    const exact: IsEqual<typeof signal, AbortSignal> = true;
    return exact;
  },
  concurrency: 1,
});
export const runtimeTaskSignal = async.timeout({
  task: (signal) => {
    const exact: IsEqual<typeof signal, AbortSignal> = true;
    return exact;
  },
  ms: 100,
});
// debounce and throttle take the runtime's signals
export const limitedBySignal = [
  async.debounce({ callback: () => {}, ms: 100, signal: controller.signal }),
  async.throttle({ callback: () => {}, ms: 100, signal: AbortSignal.timeout(50) }),
];
// @ts-expect-error the controller is not a signal
async.debounce({ callback: () => {}, ms: 100, signal: controller });
`;

const ENVIRONMENTS: ReadonlyArray<readonly [label: string, options: ts.CompilerOptions, extraRoots: string[], source: string]> = [
  [
    "without the DOM or the Node.js typings",
    { lib: ["lib.es2020.d.ts"], types: [] },
    // The timer functions src declares for itself
    [join(root, "src", "globals.d.ts")],
    `${COMMON}
// @ts-expect-error nothing declares AbortSignal here
export type Global = AbortSignal;

// Without an AbortSignal type, the signal given to fn is the AbortSignalLike
export const likeSignal = async.retry((attempt, signal) => {
  const exact: IsEqual<typeof signal, async.AbortSignalLike> = true;
  return exact;
});
export const likeCallbackSignal = async.mapLimit({
  items: [1],
  callback: (item, index, signal) => {
    const exact: IsEqual<typeof signal, async.AbortSignalLike> = true;
    return exact;
  },
  concurrency: 1,
});
export const likeTaskSignal = async.timeout({
  task: (signal) => {
    const exact: IsEqual<typeof signal, async.AbortSignalLike> = true;
    return exact;
  },
  ms: 100,
});
`,
  ],
  [
    "with the DOM typings only",
    { lib: ["lib.es2020.d.ts", "lib.dom.d.ts"], types: [] },
    [],
    `${COMMON}${WITH_ABORT_CONTROLLER}
// A listener of the DOM, with its this
declare const input: HTMLInputElement;
input.addEventListener("input", async.debounce({ callback: (event: Event) => event.type, ms: 300 }));
input.addEventListener(
  "input",
  async.throttle({
    callback: function (this: HTMLInputElement, event: Event) {
      return this.value + event.type;
    },
    ms: 100,
  })
);
`,
  ],
  [
    "with the Node.js typings only",
    { lib: ["lib.es2020.d.ts"], types: ["node"] },
    [],
    `${COMMON}${WITH_ABORT_CONTROLLER}
// @ts-expect-error no DOM here
export type Dom = HTMLElement;

// A listener of a Node.js emitter
import { EventEmitter } from "node:events";
const emitter = new EventEmitter();
emitter.on("change", async.debounce({ callback: (value: number) => value, ms: 100, signal: new AbortController().signal }));
`,
  ],
];

// Compiles the consumer and returns the errors found in it
function compile(options: ts.CompilerOptions, extraRoots: string[], source: string): string[] {
  const compilerOptions: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.CommonJS,
    moduleResolution: ts.ModuleResolutionKind.Node10,
    strict: true,
    exactOptionalPropertyTypes: true,
    noEmit: true,
    skipLibCheck: true,
    ...options,
  };
  const host = ts.createCompilerHost(compilerOptions, true);
  const isConsumer = (fileName: string) => toPosix(fileName) === consumerPath;
  const { fileExists, readFile, getSourceFile } = host;
  host.getCurrentDirectory = () => root;
  host.fileExists = (fileName) => isConsumer(fileName) || fileExists.call(host, fileName);
  host.readFile = (fileName) => (isConsumer(fileName) ? source : readFile.call(host, fileName));
  host.getSourceFile = (fileName, languageVersion, ...rest) =>
    isConsumer(fileName)
      ? ts.createSourceFile(fileName, source, languageVersion)
      : getSourceFile.call(host, fileName, languageVersion, ...rest);

  const program = ts.createProgram([consumerPath, ...extraRoots], compilerOptions, host);
  return ts
    .getPreEmitDiagnostics(program)
    .filter((diagnostic) => diagnostic.file === undefined || isConsumer(diagnostic.file.fileName))
    .map((diagnostic) => {
      const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
      if (!diagnostic.file || diagnostic.start === undefined) return message;
      const { line } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
      return `line ${line + 1}: ${message}`;
    });
}

describe("signal types in other environments", () => {
  test.each(ENVIRONMENTS)(
    "should compile %s",
    (_label, options, extraRoots, source) => {
      expect(compile(options, extraRoots, source)).toEqual([]);
    },
    60_000
  );
});
