// Add up a shopping cart, with every price kept in integer cents, so that
// multiplying by the quantity can't bring a rounding error
import { sumDecimal } from "@thainanluiz/tssuper/math";

const cart = [
  { name: "Notebook", priceInCents: 250, quantity: 4 },
  { name: "Pen", priceInCents: 110, quantity: 3 },
  { name: "Backpack", priceInCents: 3990, quantity: 1 },
];

// Integers add up exactly, with sumDecimal or sumBinary; divide by 100 only to
// show the total
const totalInCents = sumDecimal(cart.map((item) => item.priceInCents * item.quantity));
console.log(`Total: $${(totalInCents / 100).toFixed(2)}`); // => Total: $53.20
