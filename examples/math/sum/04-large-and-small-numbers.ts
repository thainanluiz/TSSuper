// Balance an account with a very large deposit, a small fee and the large
// withdrawal that cancels the deposit
import { sum } from "@thainanluiz/tssuper/math";

const entries = [1e16, 1, -1e16];

// Adding one by one loses the 1: 1e16 + 1 rounds back to 1e16
console.log(entries.reduce((a, b) => a + b)); // => 0

// sum adds them exactly, and only rounds the final result
console.log(sum(entries)); // => 1
