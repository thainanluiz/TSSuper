// Add a small correction between two large terms that cancel out, as in a
// physics simulation
import { sumBinary } from "@thainanluiz/tssuper/math";

const terms = [1e16, 1, -1e16];

// Adding one by one loses the 1: 1e16 + 1 rounds back to 1e16
console.log(terms.reduce((a, b) => a + b)); // => 0

// sumBinary keeps the running sum exact, so nothing is lost
console.log(sumBinary(terms)); // => 1
