// Find the median price per kilo of tomatoes, from the prices that shoppers
// typed
import { medianDecimal } from "@thainanluiz/tssuper/math";

// An odd number of prices: the one in the middle, unchanged
console.log(medianDecimal([3.5, 1.2, 2.8])); // => 2.8

// An even number: the midpoint of 2.35 and 2.7, by their decimal values,
// rounded once
console.log(medianDecimal([2.35, 1.9, 4.1, 2.7])); // => 2.525
