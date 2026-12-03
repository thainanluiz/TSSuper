// Average the readings of a sensor that hasn't sent any yet
import { meanBinary } from "@thainanluiz/tssuper/math";

const readings: number[] = [];

// An empty array has no mean: meanBinary throws a RangeError, instead of
// returning NaN, which would spread into every computation that uses it
try {
  console.log(meanBinary(readings));
} catch (error) {
  console.log("No readings yet"); // => No readings yet
}
