// Add up the amount column of a CSV file of expenses
import { sumDecimal } from "@thainanluiz/tssuper/math";

// A stand-in for the contents of the file
const csv = `item,amount
coffee,2.10
bus,4.20
snack,1.15`;

// Skip the header, take the second column of each line, and read it as a number
const amounts = csv
  .split("\n")
  .slice(1)
  .map((line) => Number(line.split(",")[1]));

// sumDecimal adds the amounts as they were written in the file
console.log(`Total: ${sumDecimal(amounts)}`); // => Total: 7.45

// The fields of a form hold text too: read them with Number() the same way, as
// in sumDecimal(fields.map(Number))
