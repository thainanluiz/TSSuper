// Find the median of a series of measurements, and keep the series in the
// order it was recorded
import { medianBinary } from "@thainanluiz/tssuper/math";

const series = [10, 9, 1, 2];

// medianBinary sorts a copy, by value, so series keeps its order
console.log(medianBinary(series)); // => 5.5
console.log(series); // => [10, 9, 1, 2]

// series.sort() would change the series, and sort the numbers as text
console.log([...series].sort()); // => [1, 10, 2, 9]
