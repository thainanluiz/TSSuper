/**
 * The order of the checks, as the TSDoc of each function with several props
 * states it: "The checks run in this order, and the first that fails is
 * thrown: …". The order is read from that sentence, so the text and the code
 * can't drift apart: for every two checks, input that fails both must throw
 * the error of the one the text puts first. Each prop is tried with a value of
 * the wrong type and, when it has one, with a value of the right type out of
 * range, which pins down "each one's type before its value": the props are
 * checked one at a time, not every type first and then every value.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { expectError } from "./helpers/errors";
import { withAnyArgs, withAnyProps } from "./helpers/props";
import { async, delay } from "./helpers/subject";
import { useFakeTimers } from "./helpers/timers";

useFakeTimers();

type ErrorClass = new (...args: any[]) => Error;
type State = Record<string, unknown>;

/** One way to fail a check: the values to set and the error they throw. */
interface Failure {
  readonly label: string;
  readonly set: State;
  readonly type: ErrorClass;
  readonly message: string;
}

interface Subject {
  /** The file whose TSDoc states the order (every overload states it). */
  readonly file: string;
  /** The valid input, as one flat object of named values. */
  readonly valid: State;
  /** Calls the function with the input. */
  readonly call: (state: State) => unknown;
  /** The ways to fail each check, by the name the text gives it. */
  readonly checks: Readonly<Record<string, readonly Failure[]>>;
}

const SENTENCE = /The checks run in this order, and the first that fails is thrown: (.+?)\.(?: |$)/g;
const EACH = ", each one's type before its value";
const RELATION = /`(\w+)` (against|with) `(\w+)`/g;

// Marks a container (props or options) to pass as an array that carries the
// other values: not an object, but with every field a check could read
const NOT_AN_OBJECT = Symbol("not an object");

/** The values of `state` other than `omit`, as the object `key` names. */
function pack(state: State, key: string, ...omit: string[]): unknown {
  const fields: State = {};
  for (const [name, value] of Object.entries(state)) {
    if (name !== key && !omit.includes(name)) fields[name] = value;
  }
  return state[key] === NOT_AN_OBJECT ? Object.assign([], fields) : fields;
}

const PROPS = "props must be an object";
const CALLBACK = "callback must be a function";
const MS = "ms must be a positive number (at most 2147483647)";
const SIGNAL = "signal must be an AbortSignal if defined";
const OPTIONS = "options must be an object if defined";

const notAnObject = (key: string, message: string): Failure[] => [
  { label: "an array", set: { [key]: NOT_AN_OBJECT }, type: TypeError, message },
];
const typeOnly = (key: string, value: unknown, message: string): Failure[] => [
  { label: JSON.stringify(value), set: { [key]: value }, type: TypeError, message },
];
const typeAndRange = (key: string, wrongType: unknown, outOfRange: number, message: string): Failure[] => [
  ...typeOnly(key, wrongType, message),
  { label: String(outOfRange), set: { [key]: outOfRange }, type: RangeError, message },
];

const callback = () => {};

const LIMIT_CHECKS = {
  props: notAnObject("props", PROPS),
  callback: typeOnly("callback", "x", CALLBACK),
  ms: typeAndRange("ms", "x", 0, MS),
  leading: typeOnly("leading", 1, "leading must be a boolean if defined"),
  trailing: typeOnly("trailing", 1, "trailing must be a boolean if defined"),
  signal: typeOnly("signal", 1, SIGNAL),
  "leading with trailing": [
    {
      label: "both false",
      set: { leading: false, trailing: false },
      type: RangeError,
      message: "leading and trailing must not both be false",
    },
  ],
};

const MAX_WAIT = "maxWait must be a positive number if defined (at most 2147483647)";

const SUBJECTS: Readonly<Record<string, Subject>> = {
  "async.debounce": {
    file: "src/async/functions/debounce.ts",
    valid: { callback, ms: 100 },
    call: (state) => withAnyProps(async.debounce)(pack(state, "props")),
    checks: {
      ...LIMIT_CHECKS,
      maxWait: typeAndRange("maxWait", "x", 0, MAX_WAIT),
      "maxWait against ms": [
        {
          label: "below ms",
          set: { ms: 100, maxWait: 50 },
          type: RangeError,
          message: "maxWait must be greater than or equal to ms",
        },
      ],
    },
  },
  "async.throttle": {
    file: "src/async/functions/throttle.ts",
    valid: { callback, ms: 100 },
    call: (state) => withAnyProps(async.throttle)(pack(state, "props")),
    checks: LIMIT_CHECKS,
  },
  "async.retry": {
    file: "src/async/functions/retry.ts",
    valid: { fn: () => 1 },
    call: (state) => withAnyArgs(async.retry)(state.fn, pack(state, "options", "fn")),
    checks: {
      fn: typeOnly("fn", "x", "fn must be a function"),
      options: notAnObject("options", OPTIONS),
      attempts: typeAndRange("attempts", "3", 0, "attempts must be a positive integer (at most 9007199254740991)"),
      delay: typeAndRange("delay", "100", -1, "delay must be a number from 0 to 2147483647 or a function"),
      shouldRetry: typeOnly("shouldRetry", 1, "shouldRetry must be a function if defined"),
      signal: typeOnly("signal", 1, SIGNAL),
    },
  },
  "async.timeout": {
    file: "src/async/functions/timeout.ts",
    valid: { task: () => 1, ms: 100 },
    call: (state) => withAnyProps(async.timeout)(pack(state, "props")),
    checks: {
      props: notAnObject("props", PROPS),
      task: typeOnly("task", 1, "task must be a function"),
      ms: typeAndRange("ms", "x", 0, MS),
      signal: typeOnly("signal", 1, SIGNAL),
    },
  },
  "async.mapLimit": {
    file: "src/async/functions/mapLimit.ts",
    valid: { items: [1], callback: () => 1, concurrency: 1 },
    call: (state) => withAnyProps(async.mapLimit)(pack(state, "props")),
    checks: {
      props: notAnObject("props", PROPS),
      items: typeOnly("items", "x", "items must be an array"),
      callback: typeOnly("callback", 1, CALLBACK),
      concurrency: typeAndRange("concurrency", "2", 0, "concurrency must be a positive integer (at most 9007199254740991)"),
      signal: typeOnly("signal", 1, SIGNAL),
    },
  },
  "delay.fixedDelay": {
    file: "src/delay/functions/fixedDelay.ts",
    valid: { ms: 100 },
    call: (state) => withAnyProps(delay.fixedDelay)(pack(state, "props")),
    checks: {
      props: notAnObject("props", PROPS),
      ms: typeAndRange("ms", "x", 0, MS),
      breakAt: typeAndRange("breakAt", "x", 0, "breakAt must be a positive number if defined (at most 2147483647)"),
      returnElapsed: typeOnly("returnElapsed", 1, "returnElapsed must be a boolean if defined"),
      signal: typeOnly("signal", 1, SIGNAL),
    },
  },
  "delay.fixedRepeater": {
    file: "src/delay/functions/fixedRepeater.ts",
    valid: { callback, ms: 100, times: 1 },
    call: (state) => withAnyProps(delay.fixedRepeater)(pack(state, "props")),
    checks: {
      props: notAnObject("props", PROPS),
      callback: typeOnly("callback", "x", CALLBACK),
      ms: typeAndRange("ms", "x", 0, MS),
      times: typeAndRange("times", "3", 0, "times must be a positive integer (at most 9007199254740991)"),
      signal: typeOnly("signal", 1, SIGNAL),
    },
  },
  "delay.sleep": {
    file: "src/delay/functions/sleep.ts",
    valid: { ms: 100 },
    call: (state) => withAnyArgs(delay.sleep)(state.ms, pack(state, "options", "ms")),
    checks: {
      ms: typeAndRange("ms", "x", 0, MS),
      options: notAnObject("options", OPTIONS),
      signal: typeOnly("signal", 1, SIGNAL),
    },
  },
};

/** Every statement of the order in the TSDoc of a file, one per overload. */
function sentences(file: string): string[] {
  const text = readFileSync(join(__dirname, "..", file), "utf8")
    .split(/\r?\n/)
    .filter((line) => /^\s*\*( |$)/.test(line))
    .map((line) => line.replace(/^\s*\* ?/, ""))
    .join(" ")
    .replace(/\s+/g, " ");
  return [...text.matchAll(SENTENCE)].map((match) => match[1] as string);
}

/**
 * The two parts of the sentence: the props, before "each one's type before its
 * value", and the relations between props after it, written as "`a` against
 * `b`" or "`a` with `b`".
 */
function split(sentence: string): { props: string; relations: string } {
  const at = sentence.indexOf(EACH);
  return at < 0
    ? { props: sentence, relations: "" }
    : { props: sentence.slice(0, at), relations: sentence.slice(at + EACH.length) };
}

/** The checks in the order the sentence gives them. */
function orderOf(sentence: string): string[] {
  const { props, relations } = split(sentence);
  return [
    ...[...props.matchAll(/`(\w+)`/g)].map((match) => match[1] as string),
    ...[...relations.matchAll(RELATION)].map((match) => `${match[1]} ${match[2]} ${match[3]}`),
  ];
}

/** Each pair of failures of two checks, the first check in the text first. */
function pairs(subject: Subject, order: readonly string[]) {
  const rows: Array<readonly [string, Failure, Failure]> = [];
  order.forEach((first, i) => {
    for (const second of order.slice(i + 1)) {
      for (const a of subject.checks[first] ?? []) {
        for (const b of subject.checks[second] ?? []) {
          // Two failures that set the same value can't both happen
          if (Object.keys(a.set).some((key) => key in b.set)) continue;
          rows.push([`${first} (${a.label}) before ${second} (${b.label})`, a, b]);
        }
      }
    }
  });
  return rows;
}

describe.each(Object.entries(SUBJECTS))("%s", (_name, subject) => {
  const found = sentences(subject.file);
  const order = found.length > 0 ? orderOf(found[0] as string) : [];

  test("should state the order of the checks, the same in every overload", () => {
    expect(found.length).toBeGreaterThan(0);
    expect(new Set(found).size).toBe(1);

    // Nothing in the sentence goes unread: the props listed as "`a`, `b` and
    // `c`", each one's type before its value, then only the relations
    const sentence = found[0] as string;
    const { props, relations } = split(sentence);
    expect(sentence).toContain(EACH);
    expect(props).toMatch(/^`\w+`(?:, `\w+`)*(?: and `\w+`)?$/);
    expect(relations.replace(RELATION, "R")).toMatch(/^(?:,? (?:then|and last|last) R)*$/);
  });

  test("should name in that order every check, and only those", () => {
    expect([...order].sort()).toEqual(Object.keys(subject.checks).sort());
  });

  test("should accept the valid input of this test", () => {
    // The base the failures are set on. The fake clock keeps the timers the
    // call starts from running, and they are cleared after the test
    expect(() => subject.call(subject.valid)).not.toThrow();
  });

  test.each(Object.values(subject.checks).flat().map((failure) => [failure.label, failure] as const))(
    "should throw the error of %s alone",
    (_label, failure) => {
      expectError(() => subject.call({ ...subject.valid, ...failure.set }), failure.type, failure.message);
    }
  );

  test.each(pairs(subject, order))("should throw the error of %s", (_label, first, second) => {
    expectError(
      () => subject.call({ ...subject.valid, ...second.set, ...first.set }),
      first.type,
      first.message
    );
  });
});
