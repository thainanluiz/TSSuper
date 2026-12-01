// formatNumber is deprecated since 0.2.1: round rounds the same way and takes
// the number directly. formatNumber keeps working, with the same results and
// error messages, and won't be removed before 1.0.0.
import { formatNumber, round } from "@thainanluiz/tssuper/math";

console.log(formatNumber({ number: 1.005, decimalPlaces: 2 })); // => 1.01
console.log(round(1.005, { decimalPlaces: 2 })); // => 1.01
