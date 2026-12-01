// Round a total after tax to cents
import { round } from "@thainanluiz/tssuper/math";

const total = 16.915;
console.log(round(total, { decimalPlaces: 2 })); // => 16.92

// total.toFixed(2) gives "16.91": it sees the binary value, slightly below
// 16.915. round uses the decimal value, as JavaScript prints the number
