// Describe the run times of a benchmark where one run was slowed down by a
// garbage collection pause
import { meanBinary, medianBinary } from "@thainanluiz/tssuper/math";

const runTimes = [1.2, 1.3, 1.25, 1.35, 9.5];

// The one slow run pulls the mean up
console.log(meanBinary(runTimes)); // => 2.92

// The median stays with the typical run
console.log(medianBinary(runTimes)); // => 1.3
