// Add up the amounts of a form, and point to the field that isn't a number
import { sumDecimal } from "@thainanluiz/tssuper/math";

// A stand-in for the fields of the form: the third one says "n/a"
const fields = ["12.50", "8", "n/a"];

try {
  console.log(sumDecimal(fields.map(Number)));
} catch (error) {
  // The error names the index of the first value that isn't a finite number
  console.log((error as Error).message); // => values[2] must be a finite number
}
