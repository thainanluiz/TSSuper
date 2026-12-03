// Add up samples that an audio or sensor library returns as a Float64Array
import { sumBinary } from "@thainanluiz/tssuper/math";

const samples = new Float64Array([0.5, 0.25, 0.125]);

// sumBinary takes only arrays: copy a typed array into one first
console.log(sumBinary(Array.from(samples))); // => 0.875
