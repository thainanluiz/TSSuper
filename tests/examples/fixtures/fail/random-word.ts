// Only numbers may depend on Math.random, not words
// Fails: line 5: documented "heads": only numbers may depend on Math.random
import { randomInt } from "@thainanluiz/tssuper/math";

console.log(randomInt({ min: 0, max: 1 }) === 0 ? "heads" : "tails"); // => heads
