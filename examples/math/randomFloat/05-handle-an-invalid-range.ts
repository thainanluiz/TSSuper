// Make up a value of at least 5, and see why it needs a max too
import { randomFloat } from "@thainanluiz/tssuper/math";

try {
  randomFloat({ min: 5 });
} catch (error) {
  // A RangeError: max defaults to 1, which is less than 5
  console.log((error as Error).message); // => min must be less than or equal to max (max defaults to 1)
}

// With a max, it works: from 5 up to, but not including, 8
console.log(randomFloat({ min: 5, max: 8 })); // => 6.513096483715 (5 to 8)
