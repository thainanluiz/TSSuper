// Show the average rating of a new product, which has no ratings yet
import { mean } from "@thainanluiz/tssuper/math";

const ratings: number[] = [];

// An empty array has no mean: mean throws a RangeError, instead of returning
// NaN, which would show as "Rated NaN"
try {
  console.log(`Rated ${mean(ratings)} out of 5`);
} catch (error) {
  console.log("No ratings yet"); // => No ratings yet
}
