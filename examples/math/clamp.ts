// Import the math module from "@thainanluiz/tssuper"
import { math } from "@thainanluiz/tssuper";

// Destructure the math module to obtain the clamp function
const { clamp } = math;

// Keep a volume level between 0 and 100, both inclusive
console.log("Volume:", clamp(150, { min: 0, max: 100 }));
console.log("Volume:", clamp(-20, { min: 0, max: 100 }));
console.log("Volume:", clamp(42, { min: 0, max: 100 }));

// Omit a bound to limit one side only: a price can't go below 0
console.log("Price after discount:", clamp(12 - 15, { min: 0 }));

// NaN throws instead of passing through, as it would with Math.min and Math.max
try {
  clamp(Number("loud"), { min: 0, max: 100 });
} catch (error) {
  console.log(error instanceof RangeError);
  console.log((error as Error).message);
}

// Example output:
// Volume: 100
// Volume: 0
// Volume: 42
// Price after discount: 0
// true
// value must be a number (not NaN)
// (The output will be the same each time you run the script)
