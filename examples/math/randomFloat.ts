// Import the math module from "@thainanluiz/tssuper"
import { math } from "@thainanluiz/tssuper";

// Destructure the math module to obtain the randomFloat function
const { randomFloat } = math;

// Without arguments, a number from 0 up to, but not including, 1, like Math.random()
console.log("Random number:", randomFloat());

// A temperature from 18 up to, but not including, 26 degrees, as test data
console.log("Temperature:", randomFloat({ min: 18, max: 26 }));

// max defaults to 1, so a min above 1 needs a max as well
try {
  randomFloat({ min: 5 });
} catch (error) {
  console.log(error instanceof RangeError);
  console.log((error as Error).message);
}

// Example output:
// Random number: 0.5437
// Temperature: 21.8
// true
// min must be less than or equal to max (max defaults to 1)
// (The numbers will be different each time you run the script. randomFloat uses
// Math.random(), so it is not for passwords, tokens or keys)
