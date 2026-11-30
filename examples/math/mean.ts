// Import the math module from "@thainanluiz/tssuper"
import { math } from "@thainanluiz/tssuper";

// Destructure the math module to obtain the mean function
const { mean } = math;

// The average of some ratings
console.log("Average rating:", mean([4, 5, 3, 5, 4]));

// mean returns the exact mean, rounded once. Adding the numbers one by one and
// dividing rounds at every step, and the errors add up
const values = [0.1, 0.2, 0.3];
console.log("reduce / length:", values.reduce((total, value) => total + value, 0) / values.length);
console.log("mean:", mean(values));

// An empty array has no mean, so it throws instead of returning NaN
try {
  mean([]);
} catch (error) {
  console.log(error instanceof RangeError);
  console.log((error as Error).message);
}

// Example output:
// Average rating: 4.2
// reduce / length: 0.20000000000000004
// mean: 0.2
// true
// values must be a non-empty array
// (The output will be the same each time you run the script)
