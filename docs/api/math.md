# math

Random integers and rounding: [randomInt](#randomint) and [formatNumber](#formatnumber).

Import the functions and types by name from `@thainanluiz/tssuper/math`,
added in 0.2.0, or use the `math` namespace of the package root, added in
0.0.4.

## Functions

### formatNumber()

> **formatNumber**(`props`): `number`

Round a number to a given number of decimal places. Halves are rounded away
from zero.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props` | [`FormatNumberProps`](#formatnumberprops) | The number and the decimal places, `{ number, decimalPlaces }`. |

#### Returns

`number`

The rounded number. It is a `number`, not a string, so trailing
zeros are not kept: `{ number: 1.2, decimalPlaces: 2 }` returns `1.2`. To
display a fixed number of digits, call `toFixed` on the result.

#### Remarks

**Rounding uses the decimal value.** The number is rounded as JavaScript
prints it (`String(number)`), not by its binary value, so `1.005` with 2
decimal places gives `1.01`, where `(1.005).toFixed(2)` gives `"1.00"`. Other
examples: `-1.005` gives `-1.01`, `2.5` with 0 decimal places gives `3`,
`-2.5` gives `-3`, and `0.1 + 0.2` with 2 decimal places gives `0.3`.

- Integers are returned unchanged. This includes every number of `2 ** 53`
  or more in absolute value, such as `1e21`.
- Numbers in exponential notation work: `1.5e-7` with 7 decimal places gives
  `2e-7`, and `1e-7` with 2 decimal places gives `0`.
- The result is never `-0`: `-0.001` with 2 decimal places gives `0`.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
- `number must be a number`: `number` is not a number, for example `"1.5"`, `null` or missing.
- `decimalPlaces must be an integer`: `decimalPlaces` is not a number, for example `"2"`, `null` or missing.

#### Throws

`RangeError`
- `number must be a finite number`: `number` is `NaN`, `Infinity` or `-Infinity`.
- `decimalPlaces must be an integer`: `decimalPlaces` is `NaN`, `Infinity`, `-Infinity` or a fraction such as `2.5`.
- `decimalPlaces must be non-negative`: `decimalPlaces` is negative.
- `decimalPlaces must be at most 100`: `decimalPlaces` is greater than 100.

#### Example

```ts
import { math } from "@thainanluiz/tssuper";

console.log(math.formatNumber({ number: 3.14159, decimalPlaces: 2 })); // 3.14
console.log(math.formatNumber({ number: 1.005, decimalPlaces: 2 })); // 1.01
console.log(math.formatNumber({ number: -2.5, decimalPlaces: 0 })); // -3
console.log(math.formatNumber({ number: 1.2, decimalPlaces: 2 }).toFixed(2)); // 1.20
```

#### See

[examples/math/formatNumber.ts](https://github.com/thainanluiz/TSSuper/blob/main/examples/math/formatNumber.ts)

#### Since

0.0.7

***

### randomInt()

> **randomInt**(`props?`): `number`

Generate a random integer between `min` and `max`, both inclusive.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props?` | [`RandomIntProps`](#randomintprops) | The bounds, `{ min, max }`. Optional: `randomInt()` is the same as `randomInt({})`. |

#### Returns

`number`

A random integer from `min` to `max`.

#### Remarks

An omitted bound (absent or `undefined`) takes its default: 0 for `min`, 10
for `max`, so `randomInt()` is the same as `randomInt({})`. Both bounds must
be safe integers, and `max - min` must be at most 9007199254740991. When an
error compares `min` and `max` and one of them was omitted, its message ends
with ` (max defaults to 10)` or ` (min defaults to 0)`.

**Not for security.** The result comes from `Math.random()`, so it is not
suitable for passwords, tokens, keys or other security-sensitive values. Use
`crypto.getRandomValues()` for those.

**Distribution.** A range of up to 2^32 (4294967296) values uses one
`Math.random()` call per result, with a bias below one in a million. A wider
range uses at least two calls and rejection sampling, so every integer in it
is equally likely. If `Math.random` is replaced by a function that always
returns the same value, a wide range still returns an integer in range after
at most 64 draws (128 calls).

`min` equal to `max` returns that value. It still calls `Math.random()` once,
so a mocked sequence stays aligned. `-0` is accepted as a bound, and the
result is never `-0`.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `props must be an object if defined`: `props` is given but is `null`, a primitive, an array or a function.
- `min must be a safe integer (between -9007199254740991 and 9007199254740991)`: `min` is not a number, for example `"1"` or `null`.
- `max must be a safe integer (between -9007199254740991 and 9007199254740991)`: `max` is not a number.

#### Throws

`RangeError`
- `min must be a safe integer (between -9007199254740991 and 9007199254740991)`: `min` is a number but not a safe integer, such as `NaN`, `Infinity`, `2.5` or `2 ** 53`.
- `max must be a safe integer (between -9007199254740991 and 9007199254740991)`: `max` is a number but not a safe integer.
- `min must be less than or equal to max`: `min` is greater than `max`, both given.
- `min must be less than or equal to max (max defaults to 10)`: `max` is omitted and `min` is greater than 10.
- `min must be less than or equal to max (min defaults to 0)`: `min` is omitted and `max` is negative.
- `max - min must be at most 9007199254740991`: the range is too wide, both bounds given, for example `{ min: -1, max: Number.MAX_SAFE_INTEGER }`.
- `max - min must be at most 9007199254740991 (max defaults to 10)`: `max` is omitted and `min` is below -9007199254740981.

#### Example

```ts
import { math } from "@thainanluiz/tssuper";

math.randomInt(); // an integer from 0 to 10
math.randomInt({ min: 1, max: 6 }); // a die roll, from 1 to 6
math.randomInt({ min: -5 }); // from -5 to 10, because max defaults to 10

try {
  math.randomInt({ min: 15 });
} catch (error) {
  console.log(error instanceof RangeError); // true
  console.log((error as Error).message); // min must be less than or equal to max (max defaults to 10)
}
```

#### See

[examples/math/randomInt.ts](https://github.com/thainanluiz/TSSuper/blob/main/examples/math/randomInt.ts)

#### Since

0.0.1

## Type Aliases

### FormatNumberProps

> **FormatNumberProps** = `object`

The props of [formatNumber](#formatnumber).

#### Since

0.0.7

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-number"></a> `number` | `number` | The number to round, a finite number. |
| <a id="property-decimalplaces"></a> `decimalPlaces` | `number` | Number of decimal places to round to, an integer from 0 to 100 (`-0` counts as `0`). |

***

### RandomIntProps

> **RandomIntProps** = `object`

The props of [randomInt](#randomint).

#### Example

Build the props elsewhere:

```ts
import { randomInt, type RandomIntProps } from "@thainanluiz/tssuper/math";

const dice: RandomIntProps = { min: 1, max: 6 };
console.log(randomInt(dice)); // an integer from 1 to 6
```

#### Since

0.0.1

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-min"></a> `min?` | `number` | Minimum value (inclusive), a safe integer from -9007199254740991 to 9007199254740991. Defaults to 0 when omitted or `undefined`. |
| <a id="property-max"></a> `max?` | `number` | Maximum value (inclusive), a safe integer not less than `min`, with `max - min` at most 9007199254740991. Defaults to 10 when omitted or `undefined`. |
