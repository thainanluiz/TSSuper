# `math.median` was removed in 0.3.0

Version 0.3.0 replaced `math.median` with two functions that say which midpoint they take when the array has an even length:

- `math.medianDecimal`, for values that people type, such as prices: [`examples/math/medianDecimal/`](../medianDecimal/)
- `math.medianBinary`, for values that come from calculations, with the same results as `math.median`: [`examples/math/medianBinary/`](../medianBinary/)

The [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary) explains which one to use.
