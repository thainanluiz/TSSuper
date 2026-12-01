// Find the median of a list of scores, and show the scores afterwards in the
// order they were entered
import { median } from "@thainanluiz/tssuper/math";

const scores = [10, 9, 1, 2];

// median sorts a copy, by value, so scores keeps its order
console.log(median(scores)); // => 5.5
console.log(scores); // => [10, 9, 1, 2]

// scores.sort() would change the list, and sort the numbers as text
console.log([...scores].sort()); // => [1, 10, 2, 9]
