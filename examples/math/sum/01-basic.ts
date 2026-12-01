// Add up the weights of three parcels, in kilograms
import { sum } from "@thainanluiz/tssuper/math";

const weights = [0.1, 0.2, 0.3];
console.log(sum(weights)); // => 0.6

// Adding them one by one, as weights.reduce((a, b) => a + b) does, gives
// 0.6000000000000001: sum adds them exactly and rounds once
