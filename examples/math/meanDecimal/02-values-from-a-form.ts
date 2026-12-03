// Show the average of the prices that a user typed in a form
import { meanDecimal } from "@thainanluiz/tssuper/math";

// A stand-in for the fields of the form, which hold text
const fields = ["2.10", "4.20"];

console.log(`Average price: ${meanDecimal(fields.map(Number))}`); // => Average price: 3.15
