# `math.mean` was removed in 0.3.0

Version 0.3.0 replaced `math.mean` with two functions that say which values they average:

- `math.meanDecimal`, for values that people type, such as grades: [`examples/math/meanDecimal/`](../meanDecimal/)
- `math.meanBinary`, for values that come from calculations, with the same results as `math.mean`: [`examples/math/meanBinary/`](../meanBinary/)

The [API reference](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-between-decimal-and-binary) explains which one to use.
