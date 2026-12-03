// Find the typical price of a coffee, from the prices typed for four cafés
import { medianDecimal } from "@thainanluiz/tssuper/math";

const prices = [4.2, 1.5, 9.9, 2.1];

// An even number of prices: the midpoint of the two in the middle, 2.1 and
// 4.2, by their decimal values, as JavaScript prints them
console.log(medianDecimal(prices)); // => 3.15

// medianBinary takes the midpoint of the stored binary values, which carry
// tiny errors, and gives 3.1500000000000004
