// crypto gives zeros here, so a value from secureRandomInt needs a range
// Fails: line 5: documented "137": printed "1"
import { secureRandomInt } from "@thainanluiz/tssuper/math";

console.log(secureRandomInt({ min: 1, max: 250 })); // => 137
