/**
 * The values the guards of the is module are tested with, each with the
 * guards that answer true for it; every other guard answers false. A value
 * added here must say what each guard answers, so no guard goes untested
 * with it.
 *
 * Each value is made again for each test (`make`), so a test cannot see
 * what another did to it. The values of another realm come from a context
 * of node:vm, as an iframe gives them in a browser; the conformance checks
 * cover the iframe and document.all.
 */
import * as nodePath from "node:path";
import { createContext, runInContext } from "node:vm";

export const GUARDS = ["isArray", "isDefined", "isNonNullable", "isPlainObject"] as const;
export type GuardName = (typeof GUARDS)[number];

export type CatalogValue = {
  /** How the value reads in the name of a test. */
  label: string;
  /** Makes the value, a new one at each call. */
  make: () => unknown;
  /** The guards that answer true for it. */
  trueFor: readonly GuardName[];
  /** True for a value that throws when inspected: a revoked proxy, a trap that throws. */
  hostile: boolean;
};

const DEFINED: readonly GuardName[] = ["isDefined", "isNonNullable"];

const value = (label: string, make: () => unknown, trueFor: readonly GuardName[] = DEFINED): CatalogValue => ({
  label,
  make,
  trueFor,
  hostile: false,
});
const plain = (label: string, make: () => unknown) => value(label, make, [...DEFINED, "isPlainObject"]);
const array = (label: string, make: () => unknown) => value(label, make, [...DEFINED, "isArray"]);
const hostile = (label: string, make: () => unknown, trueFor: readonly GuardName[] = DEFINED): CatalogValue => ({
  ...value(label, make, trueFor),
  hostile: true,
});

// One other realm for the whole run: a new context per value would only be slower
const realm = createContext();
const fromOtherRealm = (code: string) => () => runInContext(code, realm) as unknown;

class Point {
  x = 1;
}
class List extends Array<number> {}

function argumentsObject(..._args: unknown[]) {
  return arguments;
}

/** A revoked proxy of what `target` makes: every trap throws a TypeError. */
const revoked = (target: () => object) => () => {
  const { proxy, revoke } = Proxy.revocable(target(), {});
  revoke();
  return proxy;
};

/** Each trap of a proxy throws, as a hostile object would. */
const THROWING_TRAPS: ProxyHandler<object> = {
  apply: () => {
    throw new Error("the apply trap");
  },
  construct: () => {
    throw new Error("the construct trap");
  },
  defineProperty: () => {
    throw new Error("the defineProperty trap");
  },
  deleteProperty: () => {
    throw new Error("the deleteProperty trap");
  },
  get: () => {
    throw new Error("the get trap");
  },
  getOwnPropertyDescriptor: () => {
    throw new Error("the getOwnPropertyDescriptor trap");
  },
  getPrototypeOf: () => {
    throw new Error("the getPrototypeOf trap");
  },
  has: () => {
    throw new Error("the has trap");
  },
  isExtensible: () => {
    throw new Error("the isExtensible trap");
  },
  ownKeys: () => {
    throw new Error("the ownKeys trap");
  },
  preventExtensions: () => {
    throw new Error("the preventExtensions trap");
  },
  set: () => {
    throw new Error("the set trap");
  },
  setPrototypeOf: () => {
    throw new Error("the setPrototypeOf trap");
  },
};

/** The handler with only one of the throwing traps. */
const onlyTrap = (name: keyof ProxyHandler<object>): ProxyHandler<object> => ({ [name]: THROWING_TRAPS[name] });

/** A module namespace, as `import * as` gives it. */
export const MODULE_NAMESPACE: unknown = nodePath;

export const CATALOG: readonly CatalogValue[] = [
  // Nullish
  value("undefined", () => undefined, []),
  value("null", () => null, ["isDefined"]),

  // Primitives, the falsy ones first: defined and not nullish
  value("false", () => false),
  value("0", () => 0),
  value("-0", () => -0),
  value("NaN", () => Number.NaN),
  value("an empty string", () => ""),
  value("0n", () => 0n),
  value("true", () => true),
  value("1", () => 1),
  value("-1", () => -1),
  value("1.5", () => 1.5),
  value("Infinity", () => Number.POSITIVE_INFINITY),
  value("-Infinity", () => Number.NEGATIVE_INFINITY),
  value("Number.MAX_VALUE", () => Number.MAX_VALUE),
  value("Number.MIN_VALUE", () => Number.MIN_VALUE),
  value("2 ** 53", () => 2 ** 53),
  value("1n", () => 1n),
  value("a string", () => "text"),
  value('"0"', () => "0"),
  value('"false"', () => "false"),
  value('"undefined"', () => "undefined"),
  value("a symbol", () => Symbol("value")),
  value("Symbol.iterator", () => Symbol.iterator),

  // Primitives in an object
  value("new Number(0)", () => new Number(0)),
  value('new String("")', () => new String("")),
  value("new Boolean(false)", () => new Boolean(false)),
  value("Object(0n)", () => Object(0n)),
  value("Object(Symbol())", () => Object(Symbol("boxed"))),

  // Plain objects: prototype Object.prototype or null, with no
  // Symbol.toStringTag and no Symbol.iterator
  plain("{}", () => ({})),
  plain("new Object()", () => new Object()),
  plain("Object.create(Object.prototype)", () => Object.create(Object.prototype)),
  plain("Object.create(null)", () => Object.create(null)),
  plain("{ __proto__: null }", () => ({ __proto__: null })),
  plain("an object from JSON.parse", () => JSON.parse('{"a":1,"b":[2]}')),
  plain('JSON.parse with a "__proto__" key', () => JSON.parse('{"__proto__":null}')),
  plain("an object from structuredClone", () => structuredClone({ a: 1 })),
  plain("a frozen object", () => Object.freeze({ a: 1 })),
  plain("an object with a constructor property", () => ({ constructor: Map })),
  plain("an object with a getter that throws", () => ({
    get value() {
      throw new Error("the getter ran");
    },
  })),
  plain("an object with a length", () => ({ length: 0 })),
  plain("an object with a then method", () => ({ then() {} })),
  plain("an object like an error", () => ({ name: "Error", message: "failed" })),
  // A prototype without a prototype of its own, as Object.prototype of
  // another realm is: the same rule accepts both
  plain("Object.create(Object.create(null))", () => Object.create(Object.create(null))),
  plain("a proxy of {}", () => new Proxy({}, {})),

  // Objects that are not plain
  value("Object.create({})", () => Object.create({})),
  value("an instance of a class", () => new Point()),
  value("a proxy of an instance of a class", () => new Proxy(new Point(), {})),
  value("an object with Symbol.toStringTag", () => ({ [Symbol.toStringTag]: "Custom" })),
  value("an object with Symbol.iterator", () => ({ *[Symbol.iterator]() {} })),
  value("an object with an undefined Symbol.toStringTag", () => ({ [Symbol.toStringTag]: undefined })),
  value("an object that inherits Symbol.toStringTag from a prototype without a prototype", () =>
    Object.create(Object.create(null, { [Symbol.toStringTag]: { value: "Inherited" } }))
  ),
  value("Math", () => Math),
  value("JSON", () => JSON),
  value("Reflect", () => Reflect),
  value("an arguments object", () => argumentsObject(1, 2)),
  value("a module namespace", () => MODULE_NAMESPACE),
  value("an object like a module namespace", () =>
    Object.create(null, { [Symbol.toStringTag]: { value: "Module" } })
  ),
  value("new Date()", () => new Date(0)),
  value("new Map()", () => new Map()),
  value("new Set()", () => new Set()),
  value("new WeakMap()", () => new WeakMap()),
  value("a RegExp", () => /x/),
  value("new Error()", () => new Error("failed")),
  value("Promise.resolve()", () => Promise.resolve(1)),
  value("an ArrayBuffer", () => new ArrayBuffer(1)),
  value("a DataView", () => new DataView(new ArrayBuffer(1))),
  value("a Uint8Array", () => new Uint8Array(2)),
  value("an iterator of an array", () => [1].values()),
  value("a generator object", () => (function* () {})()),

  // Arrays
  array("[]", () => []),
  array("[1, 2]", () => [1, 2]),
  array("an array with holes", () => new Array(3)),
  array("a frozen array", () => Object.freeze([1])),
  array("an instance of an Array subclass", () => new List()),
  array("Array.prototype", () => Array.prototype),
  array("a proxy of []", () => new Proxy([], {})),
  array("an array from JSON.parse", () => JSON.parse("[1,{}]")),

  // Functions, of every kind
  value("a function", () => function named() {}),
  value("an arrow function", () => () => {}),
  value("a method", () => ({ method() {} }).method),
  value("an async function", () => async () => {}),
  value("a generator function", () => function* generator() {}),
  value("an async generator function", () => async function* generator() {}),
  value("a class", () => Point),
  value("a bound function", () => function bound() {}.bind(null)),
  value("a proxy of a function", () => new Proxy(() => {}, {})),
  value("a function with a then method", () => Object.assign(() => {}, { then() {} })),

  // From another realm
  plain("{} of another realm", fromOtherRealm("({})")),
  plain("Object.create(null) of another realm", fromOtherRealm("Object.create(null)")),
  plain("an object from JSON.parse of another realm", fromOtherRealm('JSON.parse(\'{"a":1}\')')),
  array("[] of another realm", fromOtherRealm("[]")),
  value("an instance of a class of another realm", fromOtherRealm("new (class Point { x = 1; })()")),
  value("new Map() of another realm", fromOtherRealm("new Map()")),
  value("new Date() of another realm", fromOtherRealm("new Date(0)")),
  value("new Error() of another realm", fromOtherRealm('new Error("failed")')),
  value("Math of another realm", fromOtherRealm("Math")),
  value("a function of another realm", fromOtherRealm("(function () {})")),

  // Hostile: inspecting them throws, and the guards answer false instead
  hostile("a revoked proxy of {}", revoked(() => ({}))),
  hostile("a revoked proxy of []", revoked(() => [])),
  hostile("a revoked proxy of a function", revoked(() => () => {})),
  hostile("a proxy of {} whose every trap throws", () => new Proxy({}, THROWING_TRAPS)),
  hostile("a proxy of {} whose getPrototypeOf trap throws", () => new Proxy({}, onlyTrap("getPrototypeOf"))),
  hostile("a proxy of {} whose has trap throws", () => new Proxy({}, onlyTrap("has"))),
  hostile("a proxy of [] whose every trap throws", () => new Proxy([], THROWING_TRAPS), [...DEFINED, "isArray"]),
  hostile("a proxy of a function whose every trap throws", () => new Proxy(() => {}, THROWING_TRAPS)),
];

/** The values of the catalog that answer as the native checks do (no hostile one). */
export const ORDINARY = CATALOG.filter((entry) => !entry.hostile);
export const HOSTILE = CATALOG.filter((entry) => entry.hostile);
