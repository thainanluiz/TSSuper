// Read a volume from a text field, and fall back to 50 when it isn't a number
import { clamp } from "@thainanluiz/tssuper/math";

// A stand-in for what the user typed
const typed = "loud";

// Number("loud") is NaN. Math.min and Math.max would pass it on; clamp throws a
// RangeError instead, so the mistake doesn't go unnoticed
let volume: number;
try {
  volume = clamp(Number(typed), { min: 0, max: 100 });
} catch (error) {
  console.log((error as Error).message); // => value must be a number (not NaN)
  volume = 50;
}
console.log(volume); // => 50
