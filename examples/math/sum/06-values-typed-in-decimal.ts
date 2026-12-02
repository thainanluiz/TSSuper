// See why sum surprises with prices typed by people, and round the total for
// now. Version 0.3.0 adds sumDecimal for values like these
import { round, sum } from "@thainanluiz/tssuper/math";

// JavaScript stores most decimal fractions with a tiny error, and sum adds the
// stored values exactly: the errors show in the result
console.log(sum([0.1, 0.2])); // => 0.30000000000000004
console.log(sum([19.99, 5.01, 0.1])); // => 25.099999999999998

// Until then, round the total to cents, or keep prices in integer cents
console.log(round(sum([19.99, 5.01, 0.1]), { decimalPlaces: 2 })); // => 25.1
