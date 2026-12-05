// Average the readings of a sensor that hasn't sent any yet
import { meanBinary } from "@thainanluiz/tssuper/math";

const readings: number[] = [];

// An empty array has no mean: meanBinary throws a RangeError, instead of
// returning NaN, which would spread into every computation that uses it
try {
  console.log(meanBinary(readings));
} catch (error) {
  // A reading that isn't a finite number throws a RangeError too: that one goes on
  if (readings.length > 0) throw error;
  console.log("No readings yet"); // => No readings yet
}
