// Move code from the deprecated formatNumber to round. formatNumber itself
// keeps working, with its results and its error messages, and won't be removed
// before 1.0.0
import { formatNumber, round } from "@thainanluiz/tssuper/math";

// Before: the number and the decimal places as props
console.log(formatNumber({ number: 1.005, decimalPlaces: 2 })); // => 1.01

// After: the number first, then the decimal places as an option, with the same
// result for every input formatNumber accepts
console.log(round(1.005, { decimalPlaces: 2 })); // => 1.01

// Only the error messages differ: update code that matches them
