# `math.sum` was removed in 0.3.0

Version 0.3.0 replaced `math.sum` with two functions that say which values they add:

- `math.sumDecimal`, for values that people type, such as prices: [`examples/math/sumDecimal/`](../sumDecimal/)
- `math.sumBinary`, for values that come from calculations, with the same results as `math.sum`: [`examples/math/sumBinary/`](../sumBinary/)

The [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary) explains which one to use.
