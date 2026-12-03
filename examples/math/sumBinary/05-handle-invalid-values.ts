// Add up the results of a computation, and find the one that went wrong
import { sumBinary } from "@thainanluiz/tssuper/math";

// A stand-in for a computation: the third ratio divides 0 by 0, which is NaN
const ratios = [1 / 2, 3 / 4, 0 / 0];

try {
  console.log(sumBinary(ratios));
} catch (error) {
  // The error names the index of the first value that isn't a finite number
  console.log((error as Error).message); // => values[2] must be a finite number
}
