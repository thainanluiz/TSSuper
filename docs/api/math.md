# math

Random numbers, rounding, limits and statistics: [randomInt](#randomint),
[randomFloat](#randomfloat), [secureRandomInt](#securerandomint), [round](#round), [clamp](#clamp),
[sumDecimal](#sumdecimal), [sumBinary](#sumbinary), [meanDecimal](#meandecimal),
[meanBinary](#meanbinary), [medianDecimal](#mediandecimal) and [medianBinary](#medianbinary). Only
[secureRandomInt](#securerandomint) is suitable for values that must be hard to
predict. [formatNumber](#formatnumber) is deprecated: use [round](#round), which rounds
the same way. [sum](#sum), [mean](#mean) and [median](#median) are deprecated
too: [sumBinary](#sumbinary), [meanBinary](#meanbinary) and [medianBinary](#medianbinary) give the
same results, the decimal functions add the numbers as JavaScript prints
them, and version 0.3.0 removes the three.

Import the functions and types by name from `@thainanluiz/tssuper/math`,
added in 0.2.0, or use the `math` namespace of the package root, added in
0.0.4.

## Functions

### clamp()

> **clamp**(`value`, `options?`): `number`

Limit a number to the range from `min` to `max`, both inclusive.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `value` | `number` | The number to limit, any number except `NaN`. |
| `options?` | [`ClampOptions`](#clampoptions) | The bounds, `{ min, max }`. Optional: `clamp(value)` is the same as `clamp(value, {})`. |

#### Returns

`number`

`min` if `value` is less than `min`, `max` if `value` is greater
than `max`, and `value` otherwise.

#### Remarks

`clamp` returns `min` if `value` is less than `min`, `max` if `value` is
greater than `max`, and `value` otherwise. Both bounds are optional: an
omitted `min` (absent or `undefined`) is `-Infinity` and an omitted `max` is
`Infinity`, so `clamp(value, { min: 0 })` only keeps the value from going
below 0, and `clamp(value)` returns `value`.

Any number is accepted as the value or a bound, including `Infinity` and
`-Infinity`, except `NaN`: where `Math.min` and `Math.max` would return
`NaN`, `clamp` throws a `RangeError`. Values are not converted, so `"5"`
throws a `TypeError`. `min` equal to `max` is allowed, and the result is
then that bound.

**Negative zero.** `-0` counts as less than `0`, as it does in `Math.min` and
`Math.max`: the result is `Math.min(Math.max(value, min), max)`.
- `clamp(-0, { min: 0 })` returns `0`, and `clamp(0, { max: -0 })` returns
  `-0`.
- `clamp(-0)` and `clamp(-0, { min: -1, max: 1 })` return `-0`: a value
  within the range is returned as it is.
- `{ min: 0, max: -0 }` doesn't throw, since `0` is not greater than `-0`,
  and the result is always `-0`.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `value must be a number (not NaN)`: `value` is not a number, for example `"5"`, `null` or missing (`clamp()`).
- `options must be an object if defined`: `options` is defined but is `null`, a primitive, an array or a function.
- `min must be a number (not NaN)`: `min` is defined but is not a number, for example `"0"` or `null`.
- `max must be a number (not NaN)`: `max` is defined but is not a number.

#### Throws

`RangeError`
- `value must be a number (not NaN)`: `value` is `NaN`.
- `min must be a number (not NaN)`: `min` is `NaN`.
- `max must be a number (not NaN)`: `max` is `NaN`.
- `min must be less than or equal to max`: `min` is greater than `max`. This needs both bounds, since an omitted one is never on the wrong side.

#### Example

```ts
import { clamp } from "@thainanluiz/tssuper/math";

console.log(clamp(150, { min: 0, max: 100 })); // => 100
console.log(clamp(42, { min: 0, max: 100 })); // => 42
console.log(clamp(-3, { min: 0 })); // => 0
```

#### See

[examples/math/clamp/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/clamp), from the basic use to the advanced ones

#### Since

0.2.1

***

### ~~formatNumber()~~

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

#### Deprecated

Use [round](#round) instead: `round(number, { decimalPlaces })`
returns the same result for every input this function accepts. This function
keeps working, with the same results and error messages, and won't be removed
before 1.0.0.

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

The same call with `round`, which replaces it:

```ts
import { formatNumber, round } from "@thainanluiz/tssuper/math";

console.log(formatNumber({ number: 1.005, decimalPlaces: 2 })); // => 1.01
console.log(round(1.005, { decimalPlaces: 2 })); // => 1.01
```

#### See

[examples/math/round/06-replace-format-number.ts](https://github.com/thainanluiz/TSSuper/blob/main/examples/math/round/06-replace-format-number.ts)

#### Since

0.0.7

***

### ~~mean()~~

> **mean**(`values`): `number`

The arithmetic mean of an array of numbers: the exact mean, rounded once to
the nearest number.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `values` | readonly `number`[] | The numbers to average, a non-empty array of finite numbers. |

#### Returns

`number`

The mean. It is never `-0`.

#### Deprecated

`mean` keeps working, but it averages the binary values of the
numbers exactly, and that surprises with values typed by people:
`mean([0.1, 0.2])` is `0.15000000000000002`. Version 0.3.0 replaces it with
`meanDecimal`, which averages the decimal values as JavaScript prints them,
and `meanBinary`, which keeps what `mean` does today, and removes `mean`.
Until then, keep amounts of money in integer cents, or round the mean with
[round](#round).

#### Remarks

**One rounding.** Adding the numbers one by one and dividing by the length
rounds at every step, and dividing the exact [sum](#sum) still rounds twice.
`mean` returns the exact mean rounded once (to the nearest number, ties to
even), so the mean of any number of copies of a value is that value. The
order of the values doesn't change the result.

**Always finite.** The mean of finite numbers is finite, even when their sum
is too large for a number: `mean([Number.MAX_VALUE, Number.MAX_VALUE])`
returns `Number.MAX_VALUE`.

**Input.** It accepts the same input as [sum](#sum), except an empty array,
which has no mean: only an array whose elements are all finite numbers.
Typed arrays, sets and other iterables throw a `TypeError` without being
read, so spread them into an array first, as in `mean([...set])`. A hole of
a sparse array counts as `undefined`. The array is not changed. Keeping the
mean exact takes about as long as [sum](#sum), several times as long as a
plain `reduce`, and a few times longer than that when the values add up
beyond `Number.MAX_VALUE`.

The result is never `-0`: `mean([-0])` and `mean([-0, 0])` return `0`.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `values must be a non-empty array`: `values` is not an array, for example missing, `null`, a typed array, a `Set` or an object with a `length`.
- `values[i] must be a finite number`: the element at index `i` is not a number, for example `"1"`, `null`, `undefined` or a hole of a sparse array. `i` is the index of the first invalid element.

#### Throws

`RangeError`
- `values must be a non-empty array`: `values` is an empty array.
- `values[i] must be a finite number`: the element at index `i` is `NaN`, `Infinity` or `-Infinity`, and no element before it is invalid.

#### Example

```ts
import { mean } from "@thainanluiz/tssuper/math";

console.log(mean([4, 5, 3, 5, 4])); // => 4.2
console.log(mean([0.1, 0.2])); // => 0.15000000000000002
```

#### See

[examples/math/mean/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/mean), from the basic use to the advanced ones

#### Since

0.2.1

***

### meanBinary()

> **meanBinary**(`values`): `number`

The arithmetic mean of an array of numbers by their binary values: the
exact mean, rounded once to the nearest number.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `values` | readonly `number`[] | The numbers to average, a non-empty array of finite numbers. |

#### Returns

`number`

The mean. It is never `-0`.

#### Remarks

**Binary values.** JavaScript stores numbers in binary, and most decimal
fractions have no exact binary value: `0.1` is stored as
`0.1000000000000000055…`. `meanBinary` averages the stored values exactly,
so with values typed in decimal it keeps those tiny errors:
`meanBinary([0.1, 0.2])` is `0.15000000000000002`. Use it for values that
come from calculations, such as measured times or scientific data, and
[meanDecimal](#meandecimal) for values typed in decimal; see
[Choosing between decimal and binary](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary).

**One rounding.** Adding the numbers one by one and dividing by the length
rounds at every step, and dividing the exact [sumBinary](#sumbinary) still rounds
twice. `meanBinary` returns the exact mean rounded once (to the nearest
number, ties to even), so the mean of any number of copies of a value is
that value. The order of the values doesn't change the result.

**Always finite.** The mean of finite numbers is finite, even when their sum
is too large for a number:
`meanBinary([Number.MAX_VALUE, Number.MAX_VALUE])` returns
`Number.MAX_VALUE`.

**Input.** It accepts the same input as [sumBinary](#sumbinary), except an empty
array, which has no mean: only an array whose elements are all finite
numbers. Typed arrays, sets and other iterables throw a `TypeError` without
being read, so spread them into an array first, as in
`meanBinary([...set])`. A hole of a sparse array counts as `undefined`. The
array is not changed. Keeping the mean exact takes about as long as
[sumBinary](#sumbinary), several times as long as a plain `reduce`, and a few
times longer than that when the values add up beyond `Number.MAX_VALUE`.

The result is never `-0`: `meanBinary([-0])` and `meanBinary([-0, 0])`
return `0`.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `values must be a non-empty array`: `values` is not an array, for example missing, `null`, a typed array, a `Set` or an object with a `length`.
- `values[i] must be a finite number`: the element at index `i` is not a number, for example `"1"`, `null`, `undefined` or a hole of a sparse array. `i` is the index of the first invalid element.

#### Throws

`RangeError`
- `values must be a non-empty array`: `values` is an empty array.
- `values[i] must be a finite number`: the element at index `i` is `NaN`, `Infinity` or `-Infinity`, and no element before it is invalid.

#### Example

```ts
import { meanBinary } from "@thainanluiz/tssuper/math";

console.log(meanBinary([4, 5, 3, 5, 4])); // => 4.2
console.log(meanBinary([0.1, 0.2])); // => 0.15000000000000002
```

#### See

[examples/math/meanBinary/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/meanBinary), from the basic use to the advanced ones

#### Since

0.3.0

***

### meanDecimal()

> **meanDecimal**(`values`): `number`

The arithmetic mean of an array of numbers by their decimal values, as
JavaScript prints them: the exact mean, rounded once to the nearest number.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `values` | readonly `number`[] | The numbers to average, a non-empty array of finite numbers. |

#### Returns

`number`

The mean. It is never `-0`.

#### Remarks

**Decimal values.** JavaScript stores numbers in binary, and most decimal
fractions have no exact binary value: `0.1` is stored as
`0.1000000000000000055…`. `meanDecimal` reads each number by its decimal
value instead, as `String(number)` prints it and as [round](#round) reads it,
so `meanDecimal([7.1, 8.2])` is `7.65` and `meanDecimal([0.1, 0.2])` is
`0.15`, where [meanBinary](#meanbinary) gives `7.6499999999999995` and
`0.15000000000000002`. Use it for values that people type, read or copy in
decimal, such as prices, grades and measurements; see
[Choosing between decimal and binary](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary).
A number that is already off when it arrives stays off: `1.1 * 3` prints as
`3.3000000000000003`, and that is the value averaged.

**One rounding.** The exact decimal sum is divided by the number of values
as a fraction, and only the result is rounded to the nearest number (ties
to even). A mean that has no end in decimal is fine: `[0.1, 0.2, 0.4]`
gives `0.23333333333333334`, the number nearest to 0.7 / 3. The mean of any
number of copies of a value is that value, and the order of the values
doesn't change the result.

**Always finite.** The mean is never below the smallest value nor above the
largest one, so it is finite even when the sum is too large for a number:
`meanDecimal([Number.MAX_VALUE, Number.MAX_VALUE])` returns
`Number.MAX_VALUE`.

**Input.** It accepts the same input as [sumDecimal](#sumdecimal), except an empty
array, which has no mean: only an array whose elements are all finite
numbers. Typed arrays, sets and other iterables throw a `TypeError` without
being read, so spread them into an array first, as in
`meanDecimal([...set])`. A hole of a sparse array counts as `undefined`. The
array is not changed. It takes about as long as [sumDecimal](#sumdecimal).

The result is never `-0`: `meanDecimal([-0])` and `meanDecimal([-0, 0])`
return `0`.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `values must be a non-empty array`: `values` is not an array, for example missing, `null`, a typed array, a `Set` or an object with a `length`.
- `values[i] must be a finite number`: the element at index `i` is not a number, for example `"1"`, `null`, `undefined` or a hole of a sparse array. `i` is the index of the first invalid element.

#### Throws

`RangeError`
- `values must be a non-empty array`: `values` is an empty array.
- `values[i] must be a finite number`: the element at index `i` is `NaN`, `Infinity` or `-Infinity`, and no element before it is invalid.

#### Example

```ts
import { meanDecimal } from "@thainanluiz/tssuper/math";

console.log(meanDecimal([7.1, 8.2])); // => 7.65
console.log(meanDecimal([0.1, 0.2, 0.4])); // => 0.23333333333333334
```

#### See

[examples/math/meanDecimal/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/meanDecimal), from the basic use to the advanced ones

#### Since

0.3.0

***

### ~~median()~~

> **median**(`values`): `number`

The median of an array of numbers: the middle value in numeric order or,
for an even length, the exact midpoint of the two middle values, rounded
once.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `values` | readonly `number`[] | The numbers, a non-empty array of finite numbers. It is not changed. |

#### Returns

`number`

The median. It is never `-0`.

#### Deprecated

`median` keeps working, but with an even number of values it
returns the exact midpoint of the two binary values in the middle, and that
surprises with values typed by people: `median([0.1, 0.2])` is
`0.15000000000000002`. With an odd number of values, it returns one of them,
unchanged. Version 0.3.0 replaces it with a new function and removes
`median`. Until then, keep amounts of money in integer cents, or round the
median with [round](#round).

#### Remarks

**Sorted by value, on a copy.** The values are copied and sorted
numerically, so the array passed in is not changed. This avoids two
pitfalls of `sort()`: it changes the array, and without a comparator it
sorts numbers as text, so `[10, 9, 1, 2].sort()` gives `[1, 10, 2, 9]`.

**Even length.** The median is the midpoint of the two middle values,
rounded once to the nearest number (ties to even). It never overflows:
`median([Number.MAX_VALUE, Number.MAX_VALUE])` returns `Number.MAX_VALUE`.

**Input.** It accepts the same input as [sum](#sum), except an empty array,
which has no median: only an array whose elements are all finite numbers.
Typed arrays, sets and other iterables throw a `TypeError` without being
read, so spread them into an array first, as in `median([...set])`. A hole
of a sparse array counts as `undefined`. The values are checked before they
are copied, so a value that is not a number is never converted. The copy
takes 8 bytes per value, and sorting it takes time proportional to
`n log n`.

The result is never `-0`: `median([-0])` and `median([-0, 0])` return `0`.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `values must be a non-empty array`: `values` is not an array, for example missing, `null`, a typed array, a `Set` or an object with a `length`.
- `values[i] must be a finite number`: the element at index `i` is not a number, for example `"1"`, `null`, `undefined` or a hole of a sparse array. `i` is the index of the first invalid element.

#### Throws

`RangeError`
- `values must be a non-empty array`: `values` is an empty array.
- `values[i] must be a finite number`: the element at index `i` is `NaN`, `Infinity` or `-Infinity`, and no element before it is invalid.

#### Example

```ts
import { median } from "@thainanluiz/tssuper/math";

console.log(median([3, 1, 2])); // => 2
console.log(median([10, 9, 1, 2])); // => 5.5
```

#### See

[examples/math/median/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/median), from the basic use to the advanced ones

#### Since

0.2.1

***

### medianBinary()

> **medianBinary**(`values`): `number`

The median of an array of numbers by their binary values: the middle value
in numeric order or, for an even length, the exact midpoint of the two
middle values, rounded once.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `values` | readonly `number`[] | The numbers, a non-empty array of finite numbers. It is not changed. |

#### Returns

`number`

The median. It is never `-0`.

#### Remarks

**Binary values.** With an odd length, the median is one of the values,
unchanged. With an even length, `medianBinary` returns the exact midpoint of
the two values in the middle as JavaScript stores them, in binary, where
most decimal fractions have no exact value (`0.1` is stored as
`0.1000000000000000055…`). So with values typed in decimal it keeps those
tiny errors: `medianBinary([0.1, 0.2])` is `0.15000000000000002`. Use it for
values that come from calculations, such as measured times or scientific
data, and [medianDecimal](#mediandecimal) for values typed in decimal; see
[Choosing between decimal and binary](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary).

**Sorted by value, on a copy.** The values are copied and sorted
numerically, so the array passed in is not changed. This avoids two
pitfalls of `sort()`: it changes the array, and without a comparator it
sorts numbers as text, so `[10, 9, 1, 2].sort()` gives `[1, 10, 2, 9]`.

**Even length.** The median is the midpoint of the two middle values,
rounded once to the nearest number (ties to even). It never overflows:
`medianBinary([Number.MAX_VALUE, Number.MAX_VALUE])` returns
`Number.MAX_VALUE`.

**Input.** It accepts the same input as [sumBinary](#sumbinary), except an empty
array, which has no median: only an array whose elements are all finite
numbers. Typed arrays, sets and other iterables throw a `TypeError` without
being read, so spread them into an array first, as in
`medianBinary([...set])`. A hole of a sparse array counts as `undefined`.
The values are checked before they are copied, so a value that is not a
number is never converted. The copy takes 8 bytes per value, and sorting it
takes time proportional to `n log n`.

The result is never `-0`: `medianBinary([-0])` and `medianBinary([-0, 0])`
return `0`.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `values must be a non-empty array`: `values` is not an array, for example missing, `null`, a typed array, a `Set` or an object with a `length`.
- `values[i] must be a finite number`: the element at index `i` is not a number, for example `"1"`, `null`, `undefined` or a hole of a sparse array. `i` is the index of the first invalid element.

#### Throws

`RangeError`
- `values must be a non-empty array`: `values` is an empty array.
- `values[i] must be a finite number`: the element at index `i` is `NaN`, `Infinity` or `-Infinity`, and no element before it is invalid.

#### Example

```ts
import { medianBinary } from "@thainanluiz/tssuper/math";

console.log(medianBinary([3, 1, 2])); // => 2
console.log(medianBinary([10, 9, 1, 2])); // => 5.5
```

#### See

[examples/math/medianBinary/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/medianBinary), from the basic use to the advanced ones

#### Since

0.3.0

***

### medianDecimal()

> **medianDecimal**(`values`): `number`

The median of an array of numbers by their decimal values, as JavaScript
prints them: the middle value in numeric order or, for an even length, the
exact midpoint of the decimal values of the two middle values, rounded once.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `values` | readonly `number`[] | The numbers, a non-empty array of finite numbers. It is not changed. |

#### Returns

`number`

The median. It is never `-0`.

#### Remarks

**Decimal values.** With an odd length, the median is one of the values,
unchanged, the same as [medianBinary](#medianbinary) gives. With an even length,
`medianDecimal` takes the midpoint of the decimal values of the two in the
middle, as `String(number)` prints them and as [round](#round) reads them,
not of the values JavaScript stores in binary, where most decimal fractions
have no exact value (`0.1` is stored as `0.1000000000000000055…`). So
`medianDecimal([0.1, 0.2])` is `0.15`, where [medianBinary](#medianbinary) gives
`0.15000000000000002`. Use it for values that people type, read or copy in
decimal, such as prices, grades and measurements; see
[Choosing between decimal and binary](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary).
A number that is already off when it arrives stays off: `1.1 * 3` prints as
`3.3000000000000003`, and that is the value used.

**Sorted by value, on a copy.** The values are copied and sorted
numerically, so the array passed in is not changed. This avoids two
pitfalls of `sort()`: it changes the array, and without a comparator it
sorts numbers as text, so `[10, 9, 1, 2].sort()` gives `[1, 10, 2, 9]`.

**Even length.** The median is the exact midpoint of the decimal values of
the two middle values, rounded once to the nearest number (ties to even);
when the two are the same number, it is that number. It never overflows:
`medianDecimal([Number.MAX_VALUE, Number.MAX_VALUE])` returns
`Number.MAX_VALUE`.

**Input.** It accepts the same input as [sumDecimal](#sumdecimal), except an empty
array, which has no median: only an array whose elements are all finite
numbers. Typed arrays, sets and other iterables throw a `TypeError` without
being read, so spread them into an array first, as in
`medianDecimal([...set])`. A hole of a sparse array counts as `undefined`.
The values are checked before they are copied, so a value that is not a
number is never converted. The copy takes 8 bytes per value, and sorting it
takes time proportional to `n log n`.

The result is never `-0`: `medianDecimal([-0])` and
`medianDecimal([-0, 0])` return `0`.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `values must be a non-empty array`: `values` is not an array, for example missing, `null`, a typed array, a `Set` or an object with a `length`.
- `values[i] must be a finite number`: the element at index `i` is not a number, for example `"1"`, `null`, `undefined` or a hole of a sparse array. `i` is the index of the first invalid element.

#### Throws

`RangeError`
- `values must be a non-empty array`: `values` is an empty array.
- `values[i] must be a finite number`: the element at index `i` is `NaN`, `Infinity` or `-Infinity`, and no element before it is invalid.

#### Example

```ts
import { medianDecimal } from "@thainanluiz/tssuper/math";

console.log(medianDecimal([3, 1, 2])); // => 2
console.log(medianDecimal([4.2, 1.5, 9.9, 2.1])); // => 3.15
```

#### See

[examples/math/medianDecimal/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/medianDecimal), from the basic use to the advanced ones

#### Since

0.3.0

***

### randomFloat()

> **randomFloat**(`props?`): `number`

Generate a random number from `min` (inclusive) up to `max` (exclusive).

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props?` | [`RandomFloatProps`](#randomfloatprops) | The bounds, `{ min, max }`. Optional: `randomFloat()` is the same as `randomFloat({})`. |

#### Returns

`number`

A random number from `min` up to, but not including, `max`, or
`min` when `min` equals `max`.

#### Remarks

An omitted bound (absent or `undefined`) takes its default: 0 for `min`, 1
for `max`, so `randomFloat()` gives a number in the same range as
`Math.random()`. Both bounds must be finite numbers. When an error compares
`min` and `max` and one of them was omitted, its message ends with
` (max defaults to 1)` or ` (min defaults to 0)`.

**Not for security.** The result comes from `Math.random()`, so it is not
suitable for passwords, tokens, keys or other security-sensitive values. See
[Choosing a random function](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-a-random-function).

**Distribution.** The result is `min + u * (max - min)`, rounded to the
nearest number, with `u` from one `Math.random()` call.
- Rounding can give exactly `max` when `u` is close to 1. `randomFloat`
  then calls `Math.random()` again, up to 64 calls in all, so the result is
  always below `max`. If `Math.random` is replaced by a function that keeps
  giving `max`, it returns `min` after the 64th call.
- When the range is so narrow that only a few numbers fit in it, they are
  not equally likely: `min` comes up about half as often as each of the
  others. For example, `{ min: 1e15, max: 1e15 + 1 }` has 8 possible
  results.
- A range wider than the largest number, such as from `-Number.MAX_VALUE`
  to `Number.MAX_VALUE`, works: the result is computed from half of each
  bound, which is exact for numbers that large.

`min` equal to `max` returns `min`. It still calls `Math.random()` once, so
a mocked sequence stays aligned. `-0` is accepted as a bound, and the result
is never `-0`.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `props must be an object if defined`: `props` is given but is `null`, a primitive, an array or a function.
- `min must be a finite number`: `min` is not a number, for example `"1"` or `null`.
- `max must be a finite number`: `max` is not a number.

#### Throws

`RangeError`
- `min must be a finite number`: `min` is `NaN`, `Infinity` or `-Infinity`.
- `max must be a finite number`: `max` is `NaN`, `Infinity` or `-Infinity`.
- `min must be less than or equal to max`: `min` is greater than `max`, both given.
- `min must be less than or equal to max (max defaults to 1)`: `max` is omitted and `min` is greater than 1.
- `min must be less than or equal to max (min defaults to 0)`: `min` is omitted and `max` is negative.

#### Example

```ts
import { randomFloat } from "@thainanluiz/tssuper/math";

// From min up to, but not including, max: 0 and 1 by default
console.log(randomFloat()); // => 0.42 (0 to 1)
console.log(randomFloat({ min: 18, max: 26 })); // => 21.8 (18 to 26)
```

#### See

[examples/math/randomFloat/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/randomFloat), from the basic use to the advanced ones

#### Since

0.2.1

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

**Not for security.** The result comes from `Math.random()`, which is not
designed to be unpredictable, so it is not suitable for values that must be
hard to predict. Use [secureRandomInt](#securerandomint) for those. See
[Choosing a random function](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-a-random-function).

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
import { randomInt } from "@thainanluiz/tssuper/math";

console.log(randomInt({ min: 1, max: 6 })); // => 4 (1 to 6)
console.log(randomInt()); // => 7 (0 to 10)
```

#### See

[examples/math/randomInt/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/randomInt), from the basic use to the advanced ones

#### Since

0.0.1

***

### round()

> **round**(`value`, `options?`): `number`

Round a number to a number of decimal places. Halves are rounded away from
zero.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `value` | `number` | The number to round, a finite number. |
| `options?` | [`RoundOptions`](#roundoptions) | The options, `{ decimalPlaces }`. Optional: `round(value)` rounds to an integer. |

#### Returns

`number`

The rounded number. It is a `number`, not a string, so trailing
zeros are not kept: `round(1.2, { decimalPlaces: 2 })` returns `1.2`. To
display a fixed number of digits, call `toFixed` on the result.

#### Remarks

**Halves away from zero.** A number exactly halfway between two results is
rounded away from zero, also below zero: `round(2.5)` returns `3` and
`round(-2.5)` returns `-3`, where `Math.round(-2.5)` returns `-2`. Without
`decimalPlaces`, the number is rounded to an integer.

**Rounding uses the decimal value.** The number is rounded as JavaScript
prints it (`String(value)`), not by its binary value, so `1.005` with 2
decimal places gives `1.01`, where `(1.005).toFixed(2)` gives `"1.00"`.
Other examples: `-1.005` gives `-1.01`, and `0.1 + 0.2` with 2 decimal
places gives `0.3`.

- Integers are returned unchanged. This includes every number of `2 ** 53`
  or more in absolute value, such as `1e21`.
- Numbers in exponential notation work: `1.5e-7` with 7 decimal places gives
  `2e-7`, and `1e-7` with 2 decimal places gives `0`.
- The result is never `-0`: `round(-0.4)` and `round(-0)` return `0`.
- `NaN`, `Infinity` and `-Infinity` throw a `RangeError`, where `Math.round`
  returns them.

`round` replaces `formatNumber` and rounds the same way:
`round(number, { decimalPlaces })` returns the same result as
`formatNumber({ number, decimalPlaces })` for every input `formatNumber`
accepts. Their error messages differ.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `value must be a finite number`: `value` is not a number, for example `"1.5"`, `null` or missing (`round()`).
- `options must be an object if defined`: `options` is defined but is `null`, a primitive, an array or a function.
- `decimalPlaces must be an integer (between 0 and 100)`: `decimalPlaces` is defined but is not a number, for example `"2"` or `null`.

#### Throws

`RangeError`
- `value must be a finite number`: `value` is `NaN`, `Infinity` or `-Infinity`.
- `decimalPlaces must be an integer (between 0 and 100)`: `decimalPlaces` is `NaN`, `Infinity`, `-Infinity`, a fraction such as `2.5`, negative or greater than 100.

#### Example

```ts
import { round } from "@thainanluiz/tssuper/math";

console.log(round(1.005, { decimalPlaces: 2 })); // => 1.01
console.log(round(2.5)); // => 3
console.log(round(-2.5)); // => -3
```

#### See

[examples/math/round/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/round), from the basic use to the advanced ones

#### Since

0.2.1

***

### secureRandomInt()

> **secureRandomInt**(`props?`): `number`

Generate a random integer between `min` and `max`, both inclusive, from
`crypto.getRandomValues()`.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `props?` | [`SecureRandomIntProps`](#securerandomintprops) | The bounds, `{ min, max }`. Optional: `secureRandomInt()` is the same as `secureRandomInt({})`. |

#### Returns

`number`

A random integer from `min` to `max`.

#### Remarks

The props, defaults, limits and error messages for invalid input are the
same as in [randomInt](#randomint): an omitted bound takes its default, 0 for
`min` and 10 for `max`, so `secureRandomInt()` is the same as
`secureRandomInt({})`.

**Source.** Each result is drawn from `crypto.getRandomValues()`, the
runtime's cryptographically secure random number generator, instead of
`Math.random()`. Its randomness is as good as that generator: this function
adds none of its own. Use it where someone could gain by predicting the
result, such as drawing the winner of a raffle or picking a verification
code. A result has at most 53 bits of randomness, too few for a token, a
session ID or a key: for those, use `crypto.randomUUID()` or fill a byte
array with `crypto.getRandomValues()`. See
[Choosing a random function](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-a-random-function).

**Distribution.** Every integer in the range is equally likely. A drawn value
that would favor some integers is discarded and drawn again (rejection
sampling), which happens less than half of the time.

**Environment notes.**
- `crypto` is read from `globalThis` each time the function is called, so a
  polyfill installed after the import works. Node.js 22 and later, Deno, Bun
  and browsers, including pages served over HTTP and web workers, provide it.
- `min` equal to `max` returns that value, but still draws once, so a
  runtime without `crypto.getRandomValues()` always throws.
- `-0` is accepted as a bound, and the result is never `-0`.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed, as in
[randomInt](#randomint). Errors from the runtime are a plain `Error`, thrown only
after the props are validated.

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

#### Throws

`Error`
- `crypto.getRandomValues is not available in this runtime`: `globalThis.crypto` is not an object, or its `getRandomValues` is not a function.
- `crypto.getRandomValues did not return a usable value in 64 draws`: 64 values in a row were discarded, which only a broken or replaced generator does.

#### Example

```ts
import { secureRandomInt } from "@thainanluiz/tssuper/math";

console.log(secureRandomInt({ min: 1, max: 250 })); // => 42 (1 to 250)

// A 6-digit verification code
const code = String(secureRandomInt({ min: 0, max: 999_999 })).padStart(6, "0");
console.log(code); // => 048213 (000000 to 999999)
```

#### See

[examples/math/secureRandomInt/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/secureRandomInt), from the basic use to the advanced ones

#### Since

0.2.1

***

### ~~sum()~~

> **sum**(`values`): `number`

Add an array of numbers: the exact sum, rounded once to the nearest number.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `values` | readonly `number`[] | The numbers to add, an array of finite numbers. |

#### Returns

`number`

The sum, `0` for an empty array. It is never `-0`.

#### Deprecated

`sum` keeps working, but it adds the binary values of the
numbers exactly, as `Math.sumPrecise` does, and that surprises with values
typed by people: `sum([0.1, 0.2])` is `0.30000000000000004`, and
`sum([19.99, 5.01, 0.1])` is `25.099999999999998`, where adding them one by
one gives `25.1`. Version 0.3.0 replaces it with `sumDecimal`, which adds the
decimal values as JavaScript prints them, and `sumBinary`, which keeps what
`sum` does today, and removes `sum`. Until then, keep amounts of money in
integer cents, or round the total with [round](#round).

#### Remarks

**One rounding.** Adding the numbers one by one, as `reduce` does, rounds
after each step, and the errors add up. `sum` keeps the running sum exact
and rounds only the final result (to the nearest number, ties to even), so
`[1e16, 1, -1e16]` gives `1` where adding in order gives `0`. The order of
the values doesn't change the result.

This is the result of the standard `Math.sumPrecise`, which not every
runtime has yet, with one difference: `sum` never returns `-0`, so `sum([])`
and `sum([-0, -0])` return `0`, where `Math.sumPrecise` returns `-0`.

**Overflow.** A partial sum too large for a number doesn't change the
result: `sum([1e308, 1e308, -1e308])` returns `1e308`, where adding in order
gives `Infinity`. Only when the exact sum itself rounds above
`Number.MAX_VALUE` is the result `Infinity`, or `-Infinity` below
`-Number.MAX_VALUE`: `sum([Number.MAX_VALUE, Number.MAX_VALUE])` returns
`Infinity`. It never throws for this.

**Input.** Only arrays are accepted: typed arrays, sets and other iterables
throw a `TypeError` without being read, so spread them into an array first,
as in `sum([...set])`. Every element must be a finite number; a hole of a
sparse array counts as `undefined`. The array is not changed, and there is
no limit on its length: it is read in a loop, without spreading it into a
call. Keeping the sum exact takes several times as long as a plain
`reduce`, more when the magnitudes of the numbers are far apart.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `values must be an array`: `values` is not an array, for example missing, `null`, a typed array, a `Set` or an object with a `length`.
- `values[i] must be a finite number`: the element at index `i` is not a number, for example `"1"`, `null`, `undefined` or a hole of a sparse array. `i` is the index of the first invalid element.

#### Throws

`RangeError`
- `values[i] must be a finite number`: the element at index `i` is `NaN`, `Infinity` or `-Infinity`, and no element before it is invalid.

#### Example

```ts
import { sum } from "@thainanluiz/tssuper/math";

console.log(sum([1e16, 1, -1e16])); // => 1
console.log(sum([0.1, 0.2])); // => 0.30000000000000004
```

#### See

[examples/math/sum/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/sum), from the basic use to the advanced ones

#### Since

0.2.1

***

### sumBinary()

> **sumBinary**(`values`): `number`

Add an array of numbers by their binary values: the exact sum, rounded once
to the nearest number.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `values` | readonly `number`[] | The numbers to add, an array of finite numbers. |

#### Returns

`number`

The sum, `0` for an empty array. It is never `-0`.

#### Remarks

**Binary values.** JavaScript stores numbers in binary, and most decimal
fractions have no exact binary value: `0.1` is stored as
`0.1000000000000000055…`. `sumBinary` adds the stored values exactly, so
with values typed in decimal it keeps those tiny errors:
`sumBinary([0.1, 0.2])` is `0.30000000000000004`. Use it for values that
come from calculations, such as scientific or statistical data, and
[sumDecimal](#sumdecimal) for values typed in decimal; see
[Choosing between decimal and binary](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary).

**One rounding.** Adding the numbers one by one, as `reduce` does, rounds
after each step, and the errors add up. `sumBinary` keeps the running sum
exact and rounds only the final result (to the nearest number, ties to
even), so `[1e16, 1, -1e16]` gives `1` where adding in order gives `0`, and
six copies of `1 / 6` give `1` where adding in order gives
`0.9999999999999999`. The order of the values doesn't change the result.

This is the result of the standard `Math.sumPrecise`, which not every
runtime has yet, with one difference: `sumBinary` never returns `-0`, so
`sumBinary([])` and `sumBinary([-0, -0])` return `0`, where
`Math.sumPrecise` returns `-0`.

**Overflow.** A partial sum too large for a number doesn't change the
result: `sumBinary([1e308, 1e308, -1e308])` returns `1e308`, where adding in
order gives `Infinity`. Only when the exact sum itself rounds above
`Number.MAX_VALUE` is the result `Infinity`, or `-Infinity` below
`-Number.MAX_VALUE`: `sumBinary([Number.MAX_VALUE, Number.MAX_VALUE])`
returns `Infinity`. It never throws for this.

**Input.** Only arrays are accepted: typed arrays, sets and other iterables
throw a `TypeError` without being read, so spread them into an array first,
as in `sumBinary([...set])`. Every element must be a finite number; a hole
of a sparse array counts as `undefined`. The array is not changed, and there
is no limit on its length: it is read in a loop, without spreading it into a
call. Keeping the sum exact takes several times as long as a plain
`reduce`, more when the magnitudes of the numbers are far apart.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `values must be an array`: `values` is not an array, for example missing, `null`, a typed array, a `Set` or an object with a `length`.
- `values[i] must be a finite number`: the element at index `i` is not a number, for example `"1"`, `null`, `undefined` or a hole of a sparse array. `i` is the index of the first invalid element.

#### Throws

`RangeError`
- `values[i] must be a finite number`: the element at index `i` is `NaN`, `Infinity` or `-Infinity`, and no element before it is invalid.

#### Example

```ts
import { sumBinary } from "@thainanluiz/tssuper/math";

console.log(sumBinary([1e16, 1, -1e16])); // => 1
console.log(sumBinary([0.1, 0.2])); // => 0.30000000000000004
```

#### See

[examples/math/sumBinary/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/sumBinary), from the basic use to the advanced ones

#### Since

0.3.0

***

### sumDecimal()

> **sumDecimal**(`values`): `number`

Add an array of numbers by their decimal values, as JavaScript prints them:
the exact sum, rounded once to the nearest number.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `values` | readonly `number`[] | The numbers to add, an array of finite numbers. |

#### Returns

`number`

The sum, `0` for an empty array. It is never `-0`.

#### Remarks

**Decimal values.** JavaScript stores numbers in binary, and most decimal
fractions have no exact binary value: `0.1` is stored as
`0.1000000000000000055…`. `sumDecimal` reads each number by its decimal
value instead, as `String(number)` prints it and as [round](#round) reads it,
so `sumDecimal([0.1, 0.2])` is `0.3` and `sumDecimal([19.99, 5.01, 0.1])` is
`25.1`, where [sumBinary](#sumbinary) gives `0.30000000000000004` and
`25.099999999999998`. Use it for values that people type, read or copy in
decimal, such as prices, grades and measurements; see
[Choosing between decimal and binary](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary).
A number that is already off when it arrives stays off: `1.1 * 3` prints as
`3.3000000000000003`, and that is the value added.

**One rounding.** The decimal sum is kept exact, however many values there
are and however far apart their sizes, and only the result is rounded to
the nearest number (ties to even). The order of the values doesn't change
the result. It is never `-0`: `sumDecimal([])` and `sumDecimal([-0, -0])`
return `0`.

**Overflow.** A partial sum too large for a number doesn't change the
result: `sumDecimal([1e308, 1e308, -1e308])` returns `1e308`. Only when the
exact sum itself rounds above `Number.MAX_VALUE` is the result `Infinity`,
or `-Infinity` below `-Number.MAX_VALUE`:
`sumDecimal([Number.MAX_VALUE, Number.MAX_VALUE])` returns `Infinity`. It
never throws for this. The decimal value of `Number.MAX_VALUE`,
`1.7976931348623157e308`, is a little below its binary value, so
`sumDecimal([Number.MAX_VALUE, 1e292])` returns `Number.MAX_VALUE` where
`sumBinary` returns `Infinity`.

**Input.** Only arrays are accepted: typed arrays, sets and other iterables
throw a `TypeError` without being read, so spread them into an array first,
as in `sumDecimal([...set])`. Every element must be a finite number; a hole
of a sparse array counts as `undefined`. The values are checked before any
of them is read for the sum. The array is not changed, and there is no limit
on its length: it is read in a loop, without spreading it into a call.

**Speed.** Safe integers are added as they are, but reading the decimal
value of a number with a fractional part takes `String(number)`, so for
such numbers `sumDecimal` takes several times as long as [sumBinary](#sumbinary).
The memory it uses doesn't grow with the length of the array.

Invalid input throws a `TypeError` for a value of the wrong type and a
`RangeError` for a value of the right type that is not allowed.

#### Throws

`TypeError`
- `values must be an array`: `values` is not an array, for example missing, `null`, a typed array, a `Set` or an object with a `length`.
- `values[i] must be a finite number`: the element at index `i` is not a number, for example `"1"`, `null`, `undefined` or a hole of a sparse array. `i` is the index of the first invalid element.

#### Throws

`RangeError`
- `values[i] must be a finite number`: the element at index `i` is `NaN`, `Infinity` or `-Infinity`, and no element before it is invalid.

#### Example

```ts
import { sumDecimal } from "@thainanluiz/tssuper/math";

console.log(sumDecimal([0.1, 0.2])); // => 0.3
console.log(sumDecimal([19.99, 5.01, 0.1])); // => 25.1
```

#### See

[examples/math/sumDecimal/](https://github.com/thainanluiz/TSSuper/tree/main/examples/math/sumDecimal), from the basic use to the advanced ones

#### Since

0.3.0

## Type Aliases

### ClampOptions

> **ClampOptions** = `object`

The options of [clamp](#clamp).

#### Since

0.2.1

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-min"></a> `min?` | `number` | Lower bound (inclusive), any number except `NaN`, including `-Infinity` and `Infinity`. Defaults to `-Infinity` when omitted or `undefined`, so nothing limits the value from below. **Since** 0.2.1 |
| <a id="property-max"></a> `max?` | `number` | Upper bound (inclusive), any number except `NaN`, not less than `min`. Defaults to `Infinity` when omitted or `undefined`, so nothing limits the value from above. **Since** 0.2.1 |

***

### ~~FormatNumberProps~~

> **FormatNumberProps** = `object`

The props of [formatNumber](#formatnumber).

#### Deprecated

Use [round](#round) with [RoundOptions](#roundoptions) instead:
`round(number, { decimalPlaces })`. This type won't be removed before 1.0.0.

#### Since

0.0.7

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-number"></a> ~~`number`~~ | `number` | The number to round, a finite number. |
| <a id="property-decimalplaces"></a> ~~`decimalPlaces`~~ | `number` | Number of decimal places to round to, an integer from 0 to 100 (`-0` counts as `0`). |

***

### RandomFloatProps

> **RandomFloatProps** = `object`

The props of [randomFloat](#randomfloat).

#### Example

Build the props elsewhere:

```ts
import { randomFloat, type RandomFloatProps } from "@thainanluiz/tssuper/math";

const temperature: RandomFloatProps = { min: 18, max: 26 };
console.log(randomFloat(temperature)); // => 21.8 (18 to 26)
```

#### Since

0.2.1

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-min-1"></a> `min?` | `number` | Minimum value (inclusive), a finite number. Defaults to 0 when omitted or `undefined`. **Since** 0.2.1 |
| <a id="property-max-1"></a> `max?` | `number` | Maximum value (exclusive), a finite number not less than `min`. Defaults to 1 when omitted or `undefined`. **Since** 0.2.1 |

***

### RandomIntProps

> **RandomIntProps** = `object`

The props of [randomInt](#randomint).

#### Example

Build the props elsewhere:

```ts
import { randomInt, type RandomIntProps } from "@thainanluiz/tssuper/math";

const dice: RandomIntProps = { min: 1, max: 6 };
console.log(randomInt(dice)); // => 4 (1 to 6)
```

#### Since

0.0.1

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-min-2"></a> `min?` | `number` | Minimum value (inclusive), a safe integer from -9007199254740991 to 9007199254740991. Defaults to 0 when omitted or `undefined`. |
| <a id="property-max-2"></a> `max?` | `number` | Maximum value (inclusive), a safe integer not less than `min`, with `max - min` at most 9007199254740991. Defaults to 10 when omitted or `undefined`. |

***

### RoundOptions

> **RoundOptions** = `object`

The options of [round](#round).

#### Since

0.2.1

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-decimalplaces-1"></a> `decimalPlaces?` | `number` | Number of decimal places to round to, an integer from 0 to 100 (`-0` counts as `0`). Defaults to `0` when omitted or `undefined`, which rounds to an integer. **Since** 0.2.1 |

***

### SecureRandomIntProps

> **SecureRandomIntProps** = `object`

The props of [secureRandomInt](#securerandomint): the same as those of
[randomInt](#randomint).

#### Since

0.2.1

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-min-3"></a> `min?` | `number` | Minimum value (inclusive), a safe integer from -9007199254740991 to 9007199254740991. Defaults to 0 when omitted or `undefined`. **Since** 0.2.1 |
| <a id="property-max-3"></a> `max?` | `number` | Maximum value (inclusive), a safe integer not less than `min`, with `max - min` at most 9007199254740991. Defaults to 10 when omitted or `undefined`. **Since** 0.2.1 |
