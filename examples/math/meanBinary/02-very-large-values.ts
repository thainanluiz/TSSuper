// Average values close to the largest number JavaScript can hold, as in an
// astronomy or physics computation
import { meanBinary } from "@thainanluiz/tssuper/math";

const values = [1e308, 1e308];

// Adding them first overflows to Infinity, and so does the division
console.log(values.reduce((a, b) => a + b) / values.length); // => Infinity

// The mean of finite numbers is always finite
console.log(meanBinary(values)); // => 1e+308
