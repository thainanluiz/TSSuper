// Import the math module from "@thainanluiz/tssuper"
import { math } from "@thainanluiz/tssuper";

// Destructure the math module to obtain the round function
const { round } = math;

// Round an average rating to 1 decimal place
console.log("Average rating:", round(4.6666, { decimalPlaces: 1 }));

// Without options, round to an integer
console.log("round(2.5):", round(2.5));

// Halves are rounded away from zero, also below zero, unlike Math.round
console.log("round(-2.5):", round(-2.5));
console.log("Math.round(-2.5):", Math.round(-2.5));

// Rounding uses the decimal value, as JavaScript prints the number, so 1.005
// rounds up, where toFixed sees its binary value, slightly below 1.005
console.log("1.005 rounded:", round(1.005, { decimalPlaces: 2 }));
console.log("1.005 with toFixed:", (1.005).toFixed(2));

// The result is a number, so trailing zeros are not kept: use toFixed to show them
console.log("Total:", round(0.1 + 0.2, { decimalPlaces: 2 }).toFixed(2));

// Example output:
// Average rating: 4.7
// round(2.5): 3
// round(-2.5): -3
// Math.round(-2.5): -2
// 1.005 rounded: 1.01
// 1.005 with toFixed: 1.00
// Total: 0.30
// (The output will be the same each time you run the script)
