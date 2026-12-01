// Draw a number from a range the user typed, and explain what is wrong when the
// range doesn't work
import { randomInt } from "@thainanluiz/tssuper/math";

// A stand-in for a form where the user only typed a minimum of 15
const typedMin = 15;

try {
  console.log(randomInt({ min: typedMin }));
} catch (error) {
  // A RangeError: max defaults to 10, which is less than 15, and the message
  // says so
  console.log((error as Error).message); // => min must be less than or equal to max (max defaults to 10)
}
