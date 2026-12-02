// See why mean surprises with values typed by people, and round the result for
// now. Version 0.3.0 adds meanDecimal for values like these
import { mean, round } from "@thainanluiz/tssuper/math";

// JavaScript stores 0.1 and 0.2 with a tiny error, and mean averages the
// stored values exactly: the error shows in the result
console.log(mean([0.1, 0.2])); // => 0.15000000000000002

// Until then, round the result to the decimal places the values have
console.log(round(mean([0.1, 0.2]), { decimalPlaces: 2 })); // => 0.15
