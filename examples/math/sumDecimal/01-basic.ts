// Add up the prices of a shopping cart, as the customer typed them
import { sumDecimal } from "@thainanluiz/tssuper/math";

const prices = [19.99, 5.01, 0.1];

// sumDecimal adds each price by its decimal value, as JavaScript prints it
console.log(sumDecimal(prices)); // => 25.1

// sumBinary adds the stored binary values, which carry tiny errors, and gives
// 25.099999999999998
