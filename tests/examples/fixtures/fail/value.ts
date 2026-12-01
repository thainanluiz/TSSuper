// The documented value is not what the line prints
// Fails: line 5: documented "150": printed "100"
import { clamp } from "@thainanluiz/tssuper/math";

console.log(clamp(150, { min: 0, max: 100 })); // => 150
