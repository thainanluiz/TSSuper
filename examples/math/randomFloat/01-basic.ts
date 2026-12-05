// Make up a temperature reading for test data, between 18 and 26 degrees
import { randomFloat } from "@thainanluiz/tssuper/math";

// From 18 up to, but not including, 26
const temperature = randomFloat({ min: 18, max: 26 });
console.log(temperature); // => 21.837461528206 (18 to 26)
