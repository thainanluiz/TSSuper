// Keep a volume level between 0 and 100
import { clamp } from "@thainanluiz/tssuper/math";

console.log(clamp(150, { min: 0, max: 100 })); // => 100
console.log("Volume:", clamp(42, { min: 0, max: 100 })); // => Volume: 42
