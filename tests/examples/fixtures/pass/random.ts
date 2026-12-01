// Roll a die: values from Math.random, with a range and without one
import { randomFloat, randomInt } from "@thainanluiz/tssuper/math";

console.log(randomInt({ min: 1, max: 6 })); // => 4 (1 to 6)
console.log("Rolled:", randomInt({ min: 1, max: 6 })); // => Rolled: 4
console.log(randomFloat({ min: 18, max: 26 })); // => 21.8 (18 to 26)
console.log(randomInt({ min: -10, max: -5 })); // => -7 (-10 to -5)
