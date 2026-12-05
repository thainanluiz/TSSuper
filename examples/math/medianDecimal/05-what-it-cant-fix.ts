// Find the median of three order totals, where one comes from a calculation,
// and see what medianDecimal can't fix
import { medianDecimal, round } from "@thainanluiz/tssuper/math";

// 3 notebooks at 1.10 each: the multiplication already gives 3.3000000000000003
const notebooks = 1.1 * 3;

// The median is the middle total, which medianDecimal returns as it came, so
// the error stays
console.log(medianDecimal([0.5, notebooks, 9.9])); // => 3.3000000000000003

// Round values that come from calculations first
console.log(medianDecimal([0.5, round(notebooks, { decimalPlaces: 2 }), 9.9])); // => 3.3
