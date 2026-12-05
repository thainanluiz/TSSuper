// Tell whether a student passes the year, which takes an average of at least 7
// over the four terms
import { meanDecimal } from "@thainanluiz/tssuper/math";

const grades = [6.5, 7.2, 6.1, 8.2];

// The grades average exactly 7, so the student passes. Adding them with + and
// dividing by 4 gives 6.999999999999999, which would fail the student
const average = meanDecimal(grades);
console.log(`${average >= 7 ? "Passed" : "Failed"} with an average of ${average}`); // => Passed with an average of 7
