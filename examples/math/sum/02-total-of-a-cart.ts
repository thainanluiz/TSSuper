// Add up a shopping cart: the price of each item times its quantity
import { sum } from "@thainanluiz/tssuper/math";

const cart = [
  { name: "Notebook", price: 2.5, quantity: 4 },
  { name: "Pen", price: 1.25, quantity: 3 },
  { name: "Backpack", price: 39.9, quantity: 1 },
];

// sum takes an array of numbers, so map the items to their subtotals first
const total = sum(cart.map((item) => item.price * item.quantity));
console.log(`Total: ${total}`); // => Total: 53.65
