// What a range checks: the documented value, the printed values, an integer
// where the example prints integers, one number in the line, the same text
// around it and the order of the bounds
// Fails: line 13: documented "7 (1 to 6)": 7 is outside the range
// Fails: line 14: documented "4 (1 to 6)": printed 10, outside the range
// Fails: line 15: documented "4.5 (1 to 6)": 4.5 should be an integer (the example prints integers there)
// Fails: line 16: documented "Roll 4 of 6 (1 to 6)": a line with a range must have exactly one number
// Fails: line 17: documented "Code: 137 (1 to 250)": printed "Ticket: 1"
// Fails: line 18: documented "4 (6 to 1)": the range must go from the smaller number to the larger one
import { randomInt, secureRandomInt } from "@thainanluiz/tssuper/math";

const roll = () => randomInt({ min: 1, max: 6 });
console.log(roll()); // => 7 (1 to 6)
console.log(randomInt({ min: 1, max: 10 })); // => 4 (1 to 6)
console.log(roll()); // => 4.5 (1 to 6)
console.log("Roll", roll(), "of", 6); // => Roll 4 of 6 (1 to 6)
console.log("Ticket:", secureRandomInt({ min: 1, max: 250 })); // => Code: 137 (1 to 250)
console.log(roll()); // => 4 (6 to 1)
