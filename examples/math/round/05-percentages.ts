// Show the result of a poll as percentages with one decimal place
import { round } from "@thainanluiz/tssuper/math";

const votes = { yes: 2, no: 1 };
const total = votes.yes + votes.no;

// 2 / 3 * 100 is 66.666…, which no number can hold exactly
const yes = round((votes.yes / total) * 100, { decimalPlaces: 1 });
const no = round((votes.no / total) * 100, { decimalPlaces: 1 });
console.log(`Yes: ${yes}%, no: ${no}%`); // => Yes: 66.7%, no: 33.3%
