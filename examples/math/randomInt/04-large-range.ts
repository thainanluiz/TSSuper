// Make up a 12-digit order number for test data
import { randomInt } from "@thainanluiz/tssuper/math";

// Any range of safe integers works, up to 9007199254740991 values, and every
// integer in it is about equally likely
const orderNumber = randomInt({ min: 100_000_000_000, max: 999_999_999_999 });
console.log(`Order ${orderNumber}`); // => Order 583920174466 (100000000000 to 999999999999)
