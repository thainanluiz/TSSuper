// Find the median of the results of a simulation
import { medianBinary } from "@thainanluiz/tssuper/math";

// An odd number of results: the one in the middle, unchanged
console.log(medianBinary([3, 1, 2])); // => 2

// An even number: the exact midpoint of the two stored values in the middle,
// rounded once
console.log(medianBinary([1 / 3, 2 / 3])); // => 0.5
