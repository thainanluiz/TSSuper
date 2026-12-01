// Show the average rating of a product as a whole number of stars
import { round } from "@thainanluiz/tssuper/math";

// Without options, round rounds to an integer: decimalPlaces defaults to 0
console.log(round(4.5)); // => 5
console.log(round(4.4)); // => 4
