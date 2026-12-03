// Average the run times of a benchmark, in seconds
import { meanBinary } from "@thainanluiz/tssuper/math";

// A stand-in for times measured with performance.now(), already in seconds
const runTimes = [1.25, 1.5, 1.75];

// The exact mean of the stored values, rounded once
console.log(meanBinary(runTimes)); // => 1.5
