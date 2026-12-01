// Make up a price for test data, between 9.99 and 19.99, with cents
import { randomFloat, round } from "@thainanluiz/tssuper/math";

// randomFloat gives many decimal places: round keeps two
const price = round(randomFloat({ min: 9.99, max: 19.99 }), { decimalPlaces: 2 });
console.log(price); // => 14.37 (9.99 to 19.99)
