# is

Type guards, which check a value of unknown type and tell TypeScript what it
is, and an assertion, which throws when a check fails: [isDefined](#isdefined),
[isNonNullable](#isnonnullable), [isArray](#isarray), [isPlainObject](#isplainobject) and
[assert](#assert).

Import them by name from `@thainanluiz/tssuper/is`, added in 0.3.2, or use
the `is` namespace of the package root, where the names keep their prefix:
`is.isDefined`, `is.assert`.

## Narrowing

A guard returns `true` or `false`, and when it returns `true`, TypeScript
narrows the type of the value it checked: inside `if (isArray(value)) { … }`,
`value` is an array. A guard narrows only to values it returns `true` for,
so the type in the `else` branch is right too. The guards accept any value
and never throw, not even for a revoked proxy.

`assert(value, message?)` throws an `Error` named `AssertionError` when
`value` is falsy. Its return type, `asserts value`, narrows the expression
you pass for the rest of the scope. TypeScript narrows only through a
declared name: taken out of a namespace, as in `const { assert } = is`, the
call fails to compile with error TS2775. See
[Type guards and assert](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#type-guards-and-assert).

## Why so few guards

The module has a guard only where `typeof`, `Array.isArray` or `instanceof`
gets the answer or the type wrong. `typeof value === "string"` already
narrows exactly, so there is no `isString`: see
[Choosing between a guard and typeof, Array.isArray or instanceof](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-a-guard-and-typeof-arrayisarray-or-instanceof).

## Functions

### assert()

> **assert**(`value`, `message?`): `asserts value`

Throw an error when `value` is falsy, and tell TypeScript that the code after
the call runs only when it is truthy.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `value` | `unknown` | The condition to check, of any type: the call throws when it is falsy. |
| `message?` | `string` \| (() => `string`) | The message of the error, or a function that returns it. Optional: `Assertion failed` by default. |

#### Returns

`asserts value`

Nothing. When it returns, `value` is truthy, and TypeScript narrows
the expression passed as `value`.

#### Remarks

**Narrowing.** The return type, `asserts value`, narrows the expression you
pass as `value` for the rest of the scope, as an `if` would, without the
block: after `assert(typeof name === "string")`, `name` is a `string`.
TypeScript narrows through an assertion function only when every name in
the call has a declared type. Calling it by its import, renamed or not, as
`is.assert(...)` from the package root, or from `import * as` works. Taken
out of a namespace, as in `const { assert } = is`, its calls fail to compile
with error TS2775; give the variable a type to fix it:
`const check: typeof assert = is.assert`.

**Truthiness.** `value` is checked as in an `if`, as `assert` of Node.js
does: `false`, `0`, `""`, `NaN`, `null` and `undefined` throw. To check that
a count is defined, write `assert(count !== undefined)`.

**The error.** It is a plain `Error` named `AssertionError`, not a class of
its own: check it with `error.name === "AssertionError"`, which also
matches the error of `assert` from Node.js. Its message is `message`, or
`Assertion failed` by default. `message` can also be a function that
returns the message: it is called only when the check fails, once and
without arguments, so a message that takes work to build costs nothing
while the checks pass. If it returns `undefined` or `null`, the default
message is used, any other value becomes the message as a string, and if
it throws, its error is thrown instead.

`message` is checked on every call, before `value`: a `message` that is
neither a string nor a function throws a `TypeError` even when `value` is
truthy, so the mistake shows at once, not on the day the check fails.

#### Throws

`TypeError`
- `message must be a string or a function if defined`: `message` is defined but is neither a string nor a function, for example `404` or `null`.

#### Throws

`Error`
- `Assertion failed`, or the message given: `value` is falsy. The error is named `AssertionError`.

#### Example

```ts
import { assert } from "@thainanluiz/tssuper/is";

const port: unknown = JSON.parse("8080");
assert(typeof port === "number", "port must be a number");
console.log(port + 1); // => 8081
```

#### See

[examples/is/assert/](https://github.com/thainanluiz/TSSuper/tree/main/examples/is/assert), from the basic use to the advanced ones

#### Since

0.3.2

***

### isArray()

> **isArray**\<`T`\>(`value`): `value is unknown extends T ? T & unknown[] : [Extract<T, readonly unknown[]>] extends [never] ? T & unknown[] : Extract<T, readonly unknown[]>`

Check that a value is an array, as `Array.isArray` does, and narrow its type
better than it does.

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-t"></a> `T` | The type of `value`, which the check narrows. |

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `value` | `T` | The value to check, of any type. |

#### Returns

`value is unknown extends T ? T & unknown[] : [Extract<T, readonly unknown[]>] extends [never] ? T & unknown[] : Extract<T, readonly unknown[]>`

`true` if `value` is an array, `false` otherwise.

#### Remarks

It returns `true` for an array, also one from another realm, such as an
iframe, and `false` for anything else, typed arrays such as a `Uint8Array`
included.

**Types.** A value of type `unknown` becomes `unknown[]`, not the `any[]` of
`Array.isArray`, so TypeScript still checks what you do with the items. From
a union, it keeps the array types, `readonly` ones included, and takes out
the rest: `string | readonly string[]` becomes `readonly string[]`, and
`string` in the `else` branch, where `Array.isArray` leaves the whole union.
A value of type `any` stays `any`.

It accepts any value and never throws: for a revoked proxy, where
`Array.isArray` throws a `TypeError`, it returns `false`.

#### Example

```ts
import { isArray } from "@thainanluiz/tssuper/is";

const tags: unknown = JSON.parse('["news", "sports"]');
if (isArray(tags)) console.log(tags.length); // => 2
```

#### See

[examples/is/isArray/](https://github.com/thainanluiz/TSSuper/tree/main/examples/is/isArray), from the basic use to the advanced ones

#### Since

0.3.2

***

### isDefined()

> **isDefined**\<`T`\>(`value`): value is T & (\{\} \| null)

Check that a value is not `undefined`, and narrow its type to the same type
without `undefined`.

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-t-1"></a> `T` | The type of `value`, which the check narrows. |

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `value` | `T` | The value to check, of any type. |

#### Returns

value is T & (\{\} \| null)

`true` if `value` is not `undefined`, `false` if it is.

#### Remarks

`null` counts as defined: `string | null | undefined` becomes
`string | null`, and a value of type `unknown` becomes `{} | null`. To drop
`null` too, use `isNonNullable`.

Its main use is as a callback: `items.filter(isDefined)` narrows the array
in every version of TypeScript, while
`items.filter((item) => item !== undefined)` narrows it only from
TypeScript 5.5 on. Where you write the check yourself, `value !== undefined`
narrows the same way.

It accepts any value and never throws. It narrows only to values it returns
`true` for, so the type in the `else` branch is right too.

#### Example

```ts
import { isDefined } from "@thainanluiz/tssuper/is";

const prices = [19.9, undefined, null, 5];
console.log(prices.filter(isDefined)); // => [19.9, null, 5]
```

#### See

[examples/is/isDefined/](https://github.com/thainanluiz/TSSuper/tree/main/examples/is/isDefined), from the basic use to the advanced ones

#### Since

0.3.2

***

### isNonNullable()

> **isNonNullable**\<`T`\>(`value`): `value is NonNullable<T>`

Check that a value is neither `null` nor `undefined`, and narrow its type to
`NonNullable<T>`.

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-t-2"></a> `T` | The type of `value`, which the check narrows. |

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `value` | `T` | The value to check, of any type. |

#### Returns

`value is NonNullable<T>`

`true` if `value` is neither `null` nor `undefined`, `false` if it
is one of them.

#### Remarks

`string | null | undefined` becomes `string`, and a value of type `unknown`
becomes `{}`. To keep `null`, where it means something, use `isDefined`.

Its main use is as a callback: `items.filter(isNonNullable)` narrows the
array in every version of TypeScript, while
`items.filter((item) => item != null)` narrows it only from TypeScript 5.5
on. Where you write the check yourself, `value != null` narrows the same
way.

It accepts any value and never throws. It narrows only to values it returns
`true` for, so the type in the `else` branch is right too.

#### Example

```ts
import { isNonNullable } from "@thainanluiz/tssuper/is";

const names = ["Ana", null, "Bia", undefined];
console.log(names.filter(isNonNullable)); // => ["Ana", "Bia"]
```

#### See

[examples/is/isNonNullable/](https://github.com/thainanluiz/TSSuper/tree/main/examples/is/isNonNullable), from the basic use to the advanced ones

#### Since

0.3.2

***

### isPlainObject()

> **isPlainObject**\<`T`\>(`value`): `value is unknown extends T ? T & Record<PropertyKey, unknown> : [Extract<T, object>] extends [never] ? T & Record<PropertyKey, unknown> : Extract<T, object> & Record<PropertyKey, unknown>`

Check that a value is a plain object, such as one made by an object literal,
`JSON.parse` or `Object.create(null)`, and narrow its type to an object
whose properties are `unknown`.

#### Type Parameters

| Type Parameter | Description |
| ------ | ------ |
| <a id="type-parameter-t-3"></a> `T` | The type of `value`, which the check narrows. |

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `value` | `T` | The value to check, of any type. |

#### Returns

`value is unknown extends T ? T & Record<PropertyKey, unknown> : [Extract<T, object>] extends [never] ? T & Record<PropertyKey, unknown> : Extract<T, object> & Record<PropertyKey, unknown>`

`true` if `value` is a plain object, `false` otherwise.

#### Remarks

Precisely, a plain object is an object whose prototype is `null` or has no
prototype itself, and that has no `Symbol.toStringTag` and no
`Symbol.iterator`, own or inherited. So a plain object from another realm,
such as an iframe or a `vm` context, counts. It returns `false` for arrays,
dates, maps, sets, errors, promises, functions, class instances, objects
made by `Object.create` from another object, `Math`, `JSON`, `arguments`
and module namespaces. It decides by the prototype, not by the
`constructor` property, and runs no getter.

**Types.** A value of type `unknown` becomes `Record<PropertyKey, unknown>`,
whose properties are `unknown` until you check them. From a union, it keeps
the object types with their properties and takes out the primitives:
`Settings | string` becomes `Settings & Record<PropertyKey, unknown>`. An
object type stays in the `else` branch too, since a value of that type may
be a class instance, which is not plain.

It accepts any value and never throws: for a revoked proxy, or a proxy whose
`getPrototypeOf` or `has` trap throws, it returns `false`.

#### Example

```ts
import { isPlainObject } from "@thainanluiz/tssuper/is";

console.log(isPlainObject(JSON.parse('{ "id": 1 }'))); // => true
console.log(isPlainObject(new Date())); // => false
```

#### See

[examples/is/isPlainObject/](https://github.com/thainanluiz/TSSuper/tree/main/examples/is/isPlainObject), from the basic use to the advanced ones

#### Since

0.3.2
