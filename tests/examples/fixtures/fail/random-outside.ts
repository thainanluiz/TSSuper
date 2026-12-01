// Without a range, a random value must lie between what the two runs print
// Fails: line 6: documented "7": 7 is outside the values the example can print there (1 to 6)
// Fails: line 7: documented "Rolled: 2.5": 2.5 should be an integer (the example prints 1 to 6 there)
import { randomInt } from "@thainanluiz/tssuper/math";

console.log(randomInt({ min: 1, max: 6 })); // => 7
console.log("Rolled:", randomInt({ min: 1, max: 6 })); // => Rolled: 2.5
