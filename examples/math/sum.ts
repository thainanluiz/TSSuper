// Import the math module from "@thainanluiz/tssuper"
import { math } from "@thainanluiz/tssuper";

// Destructure the math module to obtain the sum function
const { sum } = math;

const prices = [0.1, 0.2, 0.3];

// Adding the numbers one by one rounds after each step, and the errors add up
console.log("reduce:", prices.reduce((total, price) => total + price, 0));

// sum rounds only once: it returns the exact sum, rounded to the nearest number
console.log("sum:", sum(prices));

// An empty array sums to 0
console.log("Empty:", sum([]));

// Only arrays are accepted: spread a Set or a typed array into one first
const unique = new Set([1, 2, 2, 3]);
console.log("Set:", sum([...unique]));

// A value that is not a finite number throws, and the message gives its index
try {
  sum([1, 2, Number("n/a")]);
} catch (error) {
  console.log(error instanceof RangeError);
  console.log((error as Error).message);
}

// Example output:
// reduce: 0.6000000000000001
// sum: 0.6
// Empty: 0
// Set: 6
// true
// values[2] must be a finite number
// (The output will be the same each time you run the script)
