// Find the median price of the offers for a product
import { median } from "@thainanluiz/tssuper/math";

// An odd number of offers: the price in the middle, once they are in order
console.log(median([30, 10, 20])); // => 20

// An even number: the midpoint of the two prices in the middle, 20 and 25
console.log(median([30, 10, 20, 25])); // => 22.5
