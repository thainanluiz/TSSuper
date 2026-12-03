/**
 * is.isPlainObject: an object whose prototype is null, or is an object
 * without a prototype of its own (Object.prototype of this or of another
 * realm), with no Symbol.toStringTag and no Symbol.iterator, own or
 * inherited. It decides by the prototype, never by a constructor property,
 * reads no property (a getter never runs) and never throws. Its answer for
 * every value of the catalog is in guards.test.ts; its types, in
 * tests/types/is.test-d.ts.
 */
import { runInNewContext } from "node:vm";
import { describe, expect, test } from "vitest";
import { is } from "../helpers/subject";

// Read at each call, so a missing function fails each test, not the whole file
const isPlainObject = (value: unknown): boolean => is.isPlainObject(value);

class Point {
  x = 1;
}

describe("isPlainObject", () => {
  test("should accept the objects of literals, of JSON and with a null prototype", () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject({ a: 1, nested: { b: 2 } })).toBe(true);
    expect(isPlainObject(JSON.parse('{"a":[1,2]}'))).toBe(true);
    expect(isPlainObject(Object.create(null))).toBe(true);
    expect(isPlainObject(Object.assign(Object.create(null), { a: 1 }))).toBe(true);
  });

  test("should accept the plain objects of another realm", () => {
    expect(isPlainObject(runInNewContext("({ a: 1 })"))).toBe(true);
    expect(isPlainObject(runInNewContext("Object.create(null)"))).toBe(true);
    expect(isPlainObject(runInNewContext("new Object()"))).toBe(true);
    expect(isPlainObject(runInNewContext("new (class Point {})()"))).toBe(false);
    expect(isPlainObject(runInNewContext("[]"))).toBe(false);
  });

  test("should decide by the prototype, not by a constructor property", () => {
    expect(isPlainObject({ constructor: Point })).toBe(true);
    expect(isPlainObject({ constructor: undefined })).toBe(true);
    expect(isPlainObject(Object.setPrototypeOf({ constructor: Object }, Point.prototype))).toBe(false);
    expect(isPlainObject(Object.create(Map.prototype))).toBe(false);
  });

  test("should reject an object with a prototype in between", () => {
    expect(isPlainObject(Object.create({}))).toBe(false);
    expect(isPlainObject(Object.create({ a: 1 }))).toBe(false);
    expect(isPlainObject(new Point())).toBe(false);
    expect(isPlainObject(new (class extends Object {})())).toBe(false);
  });

  // The rule that accepts Object.prototype of another realm accepts any
  // prototype that has no prototype of its own
  test("should accept an object whose prototype has no prototype", () => {
    expect(isPlainObject(Object.create(Object.create(null)))).toBe(true);
  });

  test("should reject an object with Symbol.toStringTag or Symbol.iterator, own or inherited", () => {
    const tagged = Object.create(null, { [Symbol.toStringTag]: { value: "Tagged" } });
    const iterable = Object.create(null, { [Symbol.iterator]: { value: function* () {} } });
    expect(isPlainObject({ [Symbol.toStringTag]: "Custom" })).toBe(false);
    expect(isPlainObject({ [Symbol.toStringTag]: undefined })).toBe(false);
    expect(isPlainObject({ *[Symbol.iterator]() {} })).toBe(false);
    expect(isPlainObject(tagged)).toBe(false);
    expect(isPlainObject(iterable)).toBe(false);
    expect(isPlainObject(Object.create(tagged))).toBe(false);
    expect(isPlainObject(Object.create(iterable))).toBe(false);
  });

  test("should reject the built-in objects", () => {
    for (const value of [Math, JSON, Reflect, new Date(0), new Map(), /x/, new Error("x"), Promise.resolve(1)]) {
      expect(isPlainObject(value)).toBe(false);
    }
  });

  test("should judge a proxy by its target", () => {
    expect(isPlainObject(new Proxy({}, {}))).toBe(true);
    expect(isPlainObject(new Proxy(Object.create(null), {}))).toBe(true);
    expect(isPlainObject(new Proxy(new Point(), {}))).toBe(false);
    expect(isPlainObject(new Proxy([], {}))).toBe(false);
  });

  test("should run no getter of the value", () => {
    let reads = 0;
    const value = {
      get a() {
        reads++;
        return 1;
      },
      get [Symbol.toStringTag]() {
        reads++;
        return "Read";
      },
    };
    // It has Symbol.toStringTag, so it is not plain; knowing that takes no read
    expect(isPlainObject(value)).toBe(false);
    expect(reads).toBe(0);
  });

  test("should give false, not throw, for an object that cannot be inspected", () => {
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();
    expect(() => Object.getPrototypeOf(proxy)).toThrow(TypeError);
    expect(isPlainObject(proxy)).toBe(false);

    const boom = new Error("boom");
    const throwing = (trap: "getPrototypeOf" | "has") =>
      new Proxy(
        {},
        {
          [trap]: () => {
            throw boom;
          },
        }
      );
    expect(isPlainObject(throwing("getPrototypeOf"))).toBe(false);
    expect(isPlainObject(throwing("has"))).toBe(false);
  });
});
