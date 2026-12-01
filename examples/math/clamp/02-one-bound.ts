// Apply a coupon to a price, without letting the price go below zero
import { clamp } from "@thainanluiz/tssuper/math";

const price = 12;
const coupon = 15;

// Only min: an omitted max doesn't limit the value from above
console.log(clamp(price - coupon, { min: 0 })); // => 0
console.log(clamp(price - 5, { min: 0 })); // => 7
