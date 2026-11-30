// math.formatNumber is deprecated since 0.2.1: use math.round, which rounds the
// same way and takes the number directly (see examples/math/round.ts).
// formatNumber keeps working, with the same results and error messages, and
// won't be removed before 1.0.0.

// Import the math module from "@thainanluiz/tssuper"
import { math } from "@thainanluiz/tssuper";

// Before: formatNumber takes the number and the decimal places as props
console.log("formatNumber:", math.formatNumber({ number: 123.456789, decimalPlaces: 2 }));

// After: round takes the number, then the decimal places as an option
console.log("round:", math.round(123.456789, { decimalPlaces: 2 }));

// Both give the same result for every input formatNumber accepts, halves included
console.log("formatNumber:", math.formatNumber({ number: 1.005, decimalPlaces: 2 }));
console.log("round:", math.round(1.005, { decimalPlaces: 2 }));

// Example output:
// formatNumber: 123.46
// round: 123.46
// formatNumber: 1.01
// round: 1.01
// (The output will be the same each time you run the script)
