// Show the total of the order the user clicked on, which must be on the screen
import { assert } from "@thainanluiz/tssuper/is";

// A stand-in for the orders on the screen
const orders = [
  { id: 41, total: 25 },
  { id: 42, total: 90 },
];

const order = orders.find((item) => item.id === 42);

// An order the user clicked on is always on the screen: if it isn't, the code
// has a bug, and assert throws. After the call, TypeScript knows order is defined
assert(order !== undefined, "Order 42 is not on the screen");

console.log(`Total: $${order.total}`); // => Total: $90
