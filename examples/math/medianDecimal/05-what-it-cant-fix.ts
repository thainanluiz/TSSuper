// Find the median of two order totals, where one comes from a calculation, and
// see what medianDecimal can't fix
import { medianDecimal, round } from "@thainanluiz/tssuper/math";

// 3 notebooks at 1.10 each: the multiplication already gives 3.3000000000000003
const notebooks = 1.1 * 3;

// medianDecimal reads each value as JavaScript prints it, so the error stays
console.log(medianDecimal([notebooks, 0.1])); // => 1.7000000000000002

// Round values that come from calculations first
console.log(medianDecimal([round(notebooks, { decimalPlaces: 2 }), 0.1])); // => 1.7
