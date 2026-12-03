// Import the rows of a product file, with a message that shows the row that fails
import { assert } from "@thainanluiz/tssuper/is";

// A stand-in for the rows read from a CSV file, the second one broken
const rows = [
  { sku: "A-1", price: 10 },
  { sku: "B-2", price: -5 },
];

try {
  for (const row of rows) {
    // A function builds the message only when the check fails, so the
    // JSON.stringify of a valid row never runs
    assert(row.price >= 0, () => `Invalid price in row ${JSON.stringify(row)}`);
    console.log(`Imported ${row.sku}`);
  }
} catch (error) {
  console.log((error as Error).message);
}

// Example output:
// Imported A-1
// Invalid price in row {"sku":"B-2","price":-5}
