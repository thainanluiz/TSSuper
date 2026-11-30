// Import the math module from "@thainanluiz/tssuper"
import { math } from "@thainanluiz/tssuper";

// Destructure the math module to obtain the median and mean functions
const { median, mean } = math;

// Response times in milliseconds, with one slow outlier
const times = [120, 95, 3000, 110];

// The outlier pulls the mean up, but not the median: with an even number of
// values, the median is the midpoint of the two in the middle, 110 and 120
console.log("Mean:", mean(times));
console.log("Median:", median(times));

// median sorts a copy, by value, so the array passed in doesn't change
console.log("Times:", times.join(", "));

// sort() without a comparator would sort the numbers as text
console.log("sort():", [...times].sort().join(", "));

// With an odd number of values, the median is the one in the middle
console.log("Median of 3, 1, 2:", median([3, 1, 2]));

// Example output:
// Mean: 831.25
// Median: 115
// Times: 120, 95, 3000, 110
// sort(): 110, 120, 3000, 95
// Median of 3, 1, 2: 2
// (The output will be the same each time you run the script)
