// Offer a random discount from the ones the store allows
import { randomInt } from "@thainanluiz/tssuper/math";

const discounts = [5, 10, 15, 20];

// A random index, from the first item to the last one
const index = randomInt({ min: 0, max: discounts.length - 1 });
console.log(`${discounts[index]}% off today`); // => 15% off today (5 to 20)
