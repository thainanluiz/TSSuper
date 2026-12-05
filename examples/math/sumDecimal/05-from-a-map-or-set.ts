// Add up the hours each person typed in their timesheet this week, kept in a Map
import { sumDecimal } from "@thainanluiz/tssuper/math";

const hours = new Map([
  ["Ana", 36.7],
  ["Bruno", 40.2],
  ["Carla", 12.4],
]);

// sumDecimal takes only arrays: spread the values of a Map or a Set into one
// first
console.log(sumDecimal([...hours.values()])); // => 89.3

// Adding the hours with + gives 89.30000000000001
