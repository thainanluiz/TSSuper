// Average samples that an audio or sensor library returns as a Float64Array
import { meanBinary } from "@thainanluiz/tssuper/math";

const samples = new Float64Array([0.5, 0.25, 0.125]);

// meanBinary takes only arrays: spread a typed array into one first
console.log(meanBinary([...samples])); // => 0.2916666666666667
