/**
 * What the four guards of the is module have in common:
 * - the answer of each one for every value of the catalog
 *   (tests/helpers/isValues.ts), always true or false;
 * - no error for any value, not even a hostile one (a revoked proxy, a trap
 *   that throws), which gets false where inspecting it fails;
 * - no change to the value and none of its code run: a proxy records the
 *   traps each guard reaches;
 * - one parameter, so `.filter(guard)` does not pass the index to it, and
 *   no this, so a guard taken out of the namespace works the same.
 */
import { describe, expect, test } from "vitest";
import { CATALOG, GUARDS, HOSTILE, MODULE_NAMESPACE, ORDINARY, type GuardName } from "../helpers/isValues";
import { seeded } from "../helpers/seeded";
import { is } from "../helpers/subject";

type Guard = (value: unknown) => boolean;

// Read at each call, so a missing function fails each test, not the whole
// file. Every call below is made without the namespace, so with no this
const guard = (name: GuardName): Guard => is[name] as Guard;

// The approved definition of a plain object, to check the catalog against:
// an object whose prototype is null or has no prototype itself (as
// Object.prototype of any realm), without Symbol.toStringTag or
// Symbol.iterator, own or inherited
function plainByDefinition(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return (
    (prototype === null || Object.getPrototypeOf(prototype) === null) &&
    !(Symbol.toStringTag in value) &&
    !(Symbol.iterator in value)
  );
}

describe("the catalog of values", () => {
  test("should give each value a label of its own", () => {
    const labels = CATALOG.map((entry) => entry.label);
    expect(labels.filter((label, index) => labels.indexOf(label) !== index)).toEqual([]);
  });

  test("should say of each ordinary value what the native checks and the definition say", () => {
    const wrong = ORDINARY.filter(({ make, trueFor }) => {
      const value = make();
      return (
        trueFor.includes("isArray") !== Array.isArray(value) ||
        trueFor.includes("isDefined") !== (value !== undefined) ||
        trueFor.includes("isNonNullable") !== (value !== undefined && value !== null) ||
        trueFor.includes("isPlainObject") !== plainByDefinition(value)
      );
    }).map((entry) => entry.label);
    expect(wrong).toEqual([]);
  });

  test("should hold a module namespace, as import * as gives it", () => {
    expect(Object.prototype.toString.call(MODULE_NAMESPACE)).toBe("[object Module]");
  });

  test("should hold hostile values that throw when inspected", () => {
    const inspect = (value: unknown) => {
      Object.getPrototypeOf(value);
      return Symbol.toStringTag in (value as object) && Array.isArray(value);
    };
    const harmless = HOSTILE.filter(({ make }) => {
      try {
        inspect(make());
        return true;
      } catch {
        return false;
      }
    }).map((entry) => entry.label);
    expect(harmless).toEqual([]);
    expect(HOSTILE.length).toBeGreaterThan(0);
  });
});

describe.each(GUARDS)("is.%s", (name) => {
  const rows = CATALOG.map(({ label, make, trueFor }) => [trueFor.includes(name), label, make] as const);

  test.each(rows)("should answer %s for %s", (expected, _label, make) => {
    expect(guard(name)(make())).toBe(expected);
  });

  test.each(HOSTILE.map(({ label, make }) => [label, make] as const))(
    "should not throw for %s",
    (_label, make) => {
      const value = make();
      expect(() => guard(name)(value)).not.toThrow();
    }
  );

  test("should take one parameter", () => {
    expect(guard(name).length).toBe(1);
  });

  test("should ignore the index and the array that filter and map pass", () => {
    const values = ORDINARY.map(({ make }) => make());
    const check = guard(name) as (...args: unknown[]) => boolean;
    expect(values.map((value, index, all) => check(value, index, all))).toEqual(values.map((value) => check(value)));
  });

  test("should give the same answer called again, and through the namespace", () => {
    const answers = () => ORDINARY.map(({ make }) => guard(name)(make()));
    const throughNamespace = ORDINARY.map(({ make }) => (is[name] as Guard).call(is, make()));
    expect(answers()).toEqual(answers());
    expect(throughNamespace).toEqual(answers());
  });
});

describe("what the guards touch", () => {
  const TRAPS = [
    "apply",
    "construct",
    "defineProperty",
    "deleteProperty",
    "get",
    "getOwnPropertyDescriptor",
    "getPrototypeOf",
    "has",
    "isExtensible",
    "ownKeys",
    "preventExtensions",
    "set",
    "setPrototypeOf",
  ] as const;

  // Only isPlainObject looks inside a value: at its prototype and at
  // whether it has Symbol.toStringTag or Symbol.iterator, never reading a
  // property (a getter would run). How many times is not part of the API
  const ALLOWED: Record<GuardName, readonly string[]> = {
    isArray: [],
    isDefined: [],
    isNonNullable: [],
    isPlainObject: ["getPrototypeOf", "has"],
  };

  const TARGETS: ReadonlyArray<readonly [label: string, make: () => object]> = [
    ["{}", () => ({})],
    ["Object.create(null)", () => Object.create(null)],
    ["[]", () => []],
    ["an instance of a class", () => new (class Thing {})()],
    ["a function", () => function target() {}],
    [
      "an object with a getter",
      () => ({
        get value() {
          return 1;
        },
      }),
    ],
  ];

  /** A proxy of the target that records each trap it reaches. */
  function spied(target: object) {
    const reached: string[] = [];
    const handler: ProxyHandler<object> = {};
    for (const trap of TRAPS) {
      const forward = Reflect[trap] as (...args: unknown[]) => unknown;
      (handler as Record<string, unknown>)[trap] = (...args: unknown[]) => {
        reached.push(trap);
        return forward(...args);
      };
    }
    return { proxy: new Proxy(target, handler), reached };
  }

  describe.each(GUARDS)("is.%s", (name) => {
    test.each(TARGETS)("should only reach the allowed traps of a proxy of %s", (_label, make) => {
      const { proxy, reached } = spied(make());
      guard(name)(proxy);
      expect(reached.filter((trap) => !ALLOWED[name].includes(trap))).toEqual([]);
    });
  });
});

describe("the values of JSON.parse", () => {
  const KEYS = ["a", "b", "__proto__", "constructor", "length", "then"];
  const NUMBERS = ["0", "-0", "1.5", "-1e308", "9007199254740993", "1e-7"];
  const STRINGS = ["", "a", "0", "null", "[]", "{}"];

  /** The text of a random JSON value, nested up to `depth` levels. */
  function jsonText(next: () => number, depth: number): string {
    switch (next() % (depth === 0 ? 4 : 6)) {
      case 0:
        return "null";
      case 1:
        return next() % 2 === 0 ? "true" : "false";
      case 2:
        return NUMBERS[next() % NUMBERS.length] ?? "0";
      case 3:
        return JSON.stringify(STRINGS[next() % STRINGS.length]);
      case 4:
        return `[${Array.from({ length: next() % 4 }, () => jsonText(next, depth - 1)).join(",")}]`;
      default:
        return `{${Array.from(
          { length: next() % 4 },
          () => `${JSON.stringify(KEYS[next() % KEYS.length])}:${jsonText(next, depth - 1)}`
        ).join(",")}}`;
    }
  }

  /** A value and every value inside it. */
  function* walk(value: unknown): Generator<unknown> {
    yield value;
    if (typeof value === "object" && value !== null) {
      for (const inner of Object.values(value)) yield* walk(inner);
    }
  }

  // JSON has six kinds of value: null, booleans, numbers, strings, arrays
  // and objects. Every object of JSON.parse is plain, a "__proto__" key
  // included (it becomes an own property)
  test("should tell arrays, plain objects and null apart in every parsed value", () => {
    const next = seeded(33);
    const wrong: string[] = [];
    let checked = 0;

    for (let root = 0; root < 1000; root++) {
      const text = jsonText(next, 4);
      for (const value of walk(JSON.parse(text))) {
        checked++;
        const expected = {
          isArray: Array.isArray(value),
          isDefined: true,
          isNonNullable: value !== null,
          isPlainObject: typeof value === "object" && value !== null && !Array.isArray(value),
        };
        for (const name of GUARDS) {
          if (guard(name)(value) !== expected[name]) wrong.push(`${name}(${JSON.stringify(value)}) in ${text}`);
        }
      }
    }

    expect(wrong.slice(0, 10)).toEqual([]);
    expect(checked).toBeGreaterThan(1500);
  });
});
