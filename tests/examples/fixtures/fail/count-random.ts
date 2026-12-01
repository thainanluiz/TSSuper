// How many times a line prints depends on Math.random
// Fails: line 5: documented "Tick", but it prints 1 or 3 times, depending on Math.random
import { randomInt } from "@thainanluiz/tssuper/math";

for (let i = randomInt({ min: 1, max: 3 }); i > 0; i--) console.log("Tick"); // => Tick
