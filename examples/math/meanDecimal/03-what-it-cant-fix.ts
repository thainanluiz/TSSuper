// Average amounts where one of them comes from a calculation, and see what
// meanDecimal can't fix
import { meanDecimal, round } from "@thainanluiz/tssuper/math";

// The multiplication already gives 3.3000000000000003
const computed = 1.1 * 3;

// meanDecimal reads each value as JavaScript prints it, so the error stays
console.log(meanDecimal([computed, 0.1])); // => 1.7000000000000002

// Round values that come from calculations first
console.log(meanDecimal([round(computed, { decimalPlaces: 2 }), 0.1])); // => 1.7
