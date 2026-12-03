// Report the typical run time of a benchmark, in seconds
import { medianBinary } from "@thainanluiz/tssuper/math";

// A stand-in for times measured with performance.now(), already in seconds
const runTimes = [2.5, 0.5, 1.5, 4];

// An even number of values: the midpoint of the two in the middle, 1.5 and 2.5
console.log(medianBinary(runTimes)); // => 2
