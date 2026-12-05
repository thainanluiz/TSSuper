// Make up a probability for test data, from 0 up to, but not including, 1
import { randomFloat } from "@thainanluiz/tssuper/math";

// Without props, randomFloat() gives a number in the same range as Math.random()
console.log(randomFloat()); // => 0.420731598716 (0 to 1)
