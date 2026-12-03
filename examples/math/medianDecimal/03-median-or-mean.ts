// Describe the distances to work, in kilometers, typed in a survey, where one
// person typed 58 instead of 5.8
import { meanDecimal, medianDecimal } from "@thainanluiz/tssuper/math";

const distances = [5.3, 5.7, 6.1, 4.9, 58];

// The one wrong answer pulls the mean up
console.log(meanDecimal(distances)); // => 16

// The median stays with the typical answer
console.log(medianDecimal(distances)); // => 5.7
