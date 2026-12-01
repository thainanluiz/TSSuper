// Show a price with exactly two decimal places
import { round } from "@thainanluiz/tssuper/math";

// round returns a number, so 1.20 is just 1.2
const price = round(1.199, { decimalPlaces: 2 });
console.log(price); // => 1.2

// To show the zero, format the rounded number with toFixed
console.log(`$${price.toFixed(2)}`); // => $1.20
