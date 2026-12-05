// Add up amounts where one of them comes from a calculation, and see what
// sumDecimal can't fix
import { round, sumDecimal } from "@thainanluiz/tssuper/math";

// 3 notebooks at 1.10 each: the multiplication already gives 3.3000000000000003
const notebooks = 1.1 * 3;

// sumDecimal reads each value as JavaScript prints it, so the error that came
// with the calculation stays in the total
console.log(sumDecimal([notebooks, 0.1])); // => 3.4000000000000004

// Round values that come from calculations first, then add them
console.log(sumDecimal([round(notebooks, { decimalPlaces: 2 }), 0.1])); // => 3.4
