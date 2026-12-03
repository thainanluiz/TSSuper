// Add up the hours each person typed in their timesheet this week, kept in a Map
import { sumDecimal } from "@thainanluiz/tssuper/math";

const hours = new Map([
  ["Ana", 38.5],
  ["Bruno", 40],
  ["Carla", 12.25],
]);

// sumDecimal takes only arrays: spread the values of a Map or a Set into one
// first
console.log(sumDecimal([...hours.values()])); // => 90.75
