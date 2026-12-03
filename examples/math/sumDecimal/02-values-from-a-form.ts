// Add up the amounts that a user typed in the fields of an expense form
import { sumDecimal } from "@thainanluiz/tssuper/math";

// A stand-in for the fields of the form, which hold text
const fields = ["10.20", "5.60", "3.30"];

// Number() reads each field, and sumDecimal adds what the user typed
console.log(sumDecimal(fields.map(Number))); // => 19.1
