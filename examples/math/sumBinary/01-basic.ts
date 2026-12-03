// Check that the probabilities of the six faces of a fair die add up to 1
import { sumBinary } from "@thainanluiz/tssuper/math";

// Each probability is a computed value, 1 / 6
const probabilities = Array.from({ length: 6 }, () => 1 / 6);

// sumBinary adds the stored values exactly and rounds only the result
console.log(sumBinary(probabilities)); // => 1

// Adding them one by one rounds after each step, and gives 0.9999999999999999
