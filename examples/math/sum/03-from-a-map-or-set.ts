// Add up the hours each person worked this week, kept in a Map
import { sum } from "@thainanluiz/tssuper/math";

const hours = new Map([
  ["Ana", 38.5],
  ["Bruno", 40],
  ["Carla", 12.25],
]);

// sum takes only arrays: spread the values of a Map or a Set into one first
console.log(sum([...hours.values()])); // => 90.75
