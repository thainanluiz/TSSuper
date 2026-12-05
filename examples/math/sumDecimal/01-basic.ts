// Add up the prices of a shopping cart, as the customer typed them
import { sumDecimal } from "@thainanluiz/tssuper/math";

const prices = [10.2, 5.6, 3.3];

// sumDecimal adds each price by its decimal value, as JavaScript prints it
console.log(sumDecimal(prices)); // => 19.1

// Adding the prices with + gives 19.099999999999998, and so does sumBinary,
// which adds the stored binary values, with their tiny errors
