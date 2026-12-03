// Find the median price of a product list, and keep the list in the order the
// prices were typed
import { medianDecimal } from "@thainanluiz/tssuper/math";

const prices = [12.5, 8.9, 10.3, 11.6];

// medianDecimal sorts a copy, by value, so prices keeps its order
console.log(medianDecimal(prices)); // => 10.95
console.log(prices); // => [12.5, 8.9, 10.3, 11.6]
