// Show the average of a student's two test grades
import { meanDecimal } from "@thainanluiz/tssuper/math";

const grades = [7.1, 8.2];

// meanDecimal averages each grade by its decimal value, as JavaScript prints it
console.log(meanDecimal(grades)); // => 7.65

// meanBinary averages the stored binary values, which carry tiny errors, and
// gives 7.6499999999999995
