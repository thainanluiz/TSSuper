# math

Random integers and rounding: [randomInt](#randomint) and [formatNumber](#formatnumber).

Import the functions and types by name from `@thainanluiz/tssuper/math`, or
use the `math` namespace of the package root.

## Since

0.2.0

## Functions

### formatNumber()

> **formatNumber**(`props`): `number`

Round a number to a given number of decimal places.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props` | [`FormatNumberProps`](#formatnumberprops) | The number and the decimal places, `{ number, decimalPlaces }`. |

#### Returns

`number`

The rounded number.

#### Remarks

Halves are rounded away from zero based on the decimal value, so 1.005
becomes 1.01, and the result is never -0.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `props must be an object`: `props` is missing, `null`, a primitive, an array or a function.
- `number must be a number`: `number` is not a number.
- `decimalPlaces must be an integer`: `decimalPlaces` is not a number.

#### Throws

`RangeError`
- `number must be a finite number`: `number` is `NaN`, `Infinity` or `-Infinity`.
- `decimalPlaces must be an integer`: `decimalPlaces` is a number but not an integer, such as `NaN`, `Infinity` or `2.5`.
- `decimalPlaces must be non-negative`: `decimalPlaces` is negative.
- `decimalPlaces must be at most 100`: `decimalPlaces` is greater than 100.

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
| `props?` | [`RandomIntProps`](#randomintprops) | The bounds, `{ min = 0, max = 10 }`. Optional. |

#### Returns

`number`

A random integer from `min` to `max`.

#### Remarks

An omitted bound (absent or `undefined`) takes its default: 0 for `min`, 10
for `max`. Both bounds must be safe integers, and `max - min` must be at
most 9007199254740991. When an error compares `min` and `max` and one of
them was omitted, its message ends with ` (max defaults to 10)` or
` (min defaults to 0)`.

A range of up to 2^32 values uses one `Math.random()` call (any bias is
below one in a million); a wider range uses at least two calls, and every
integer in it is equally likely. Because the result comes from
`Math.random()`, it is not suitable for passwords, tokens, keys or other
security-sensitive values; use `crypto.getRandomValues()` for those.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `props must be an object if defined`: `props` is `null`, a primitive, an array or a function.
- `min must be a safe integer (between -9007199254740991 and 9007199254740991)`: `min` is not a number.
- `max must be a safe integer (between -9007199254740991 and 9007199254740991)`: `max` is not a number.

#### Throws

`RangeError`
- `min must be a safe integer (between -9007199254740991 and 9007199254740991)`: `min` is a number but not a safe integer.
- `max must be a safe integer (between -9007199254740991 and 9007199254740991)`: `max` is a number but not a safe integer.
- `min must be less than or equal to max`: `min` is greater than `max`.
- `max - min must be at most 9007199254740991`: the range is too wide.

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
| <a id="property-decimalplaces"></a> `decimalPlaces` | `number` | Number of decimal places to round to (integer from 0 to 100). |
| <a id="property-number"></a> `number` | `number` | The number to be formatted. Must be finite. |

***

### RandomIntProps

> **RandomIntProps** = `object`

The props of [randomInt](#randomint).

#### Since

0.0.1

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-max"></a> `max?` | `number` | Maximum value (inclusive), a safe integer not less than `min`, with `max - min` at most 9007199254740991. Defaults to 10 when omitted or `undefined`. |
| <a id="property-min"></a> `min?` | `number` | Minimum value (inclusive), a safe integer from -9007199254740991 to 9007199254740991. Defaults to 0 when omitted or `undefined`. |
