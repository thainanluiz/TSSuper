// Make up scores for test data: from 0 to 10, and from 0 to 3 stars
import { randomInt } from "@thainanluiz/tssuper/math";

// Without props, the range is from 0 to 10
console.log(randomInt()); // => 7 (0 to 10)

// An omitted bound takes its default: here min is 0
console.log(randomInt({ max: 3 })); // => 2 (0 to 3)
