// See why the median of an even number of decimal values can surprise, and
// round it for now
import { median, round } from "@thainanluiz/tssuper/math";

// With an odd number of values, the median is one of them, unchanged
console.log(median([0.1, 0.2, 0.3])); // => 0.2

// With an even number, it is the midpoint of the stored binary values, which
// carry a tiny error: the error shows in the result
console.log(median([0.1, 0.2])); // => 0.15000000000000002

// Until version 0.3.0 replaces median, round the result
console.log(round(median([0.1, 0.2]), { decimalPlaces: 2 })); // => 0.15
