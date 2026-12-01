// Round temperature changes, which can be positive or negative, the same way
// on both sides of zero
import { round } from "@thainanluiz/tssuper/math";

// A half is rounded away from zero, so +2.5 and -2.5 give 3 and -3
console.log(round(2.5)); // => 3
console.log(round(-2.5)); // => -3

// Math.round rounds halves up instead: Math.round(-2.5) gives -2
