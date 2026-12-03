// Show why a draw failed. The message ends in parentheses that are not a
// range, so they are compared as text
import { meanBinary, secureRandomInt } from "@thainanluiz/tssuper/math";

try {
  secureRandomInt({ min: 15 });
} catch (error) {
  console.log((error as Error).message); // => min must be less than or equal to max (max defaults to 10)
}

try {
  meanBinary([]);
} catch (error) {
  console.log(error instanceof RangeError, (error as Error).message); // => true values must be a non-empty array
}
