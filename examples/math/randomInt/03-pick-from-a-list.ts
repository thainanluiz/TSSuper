// Pick the length of the next round of a quiz game, from the ones the game allows
import { randomInt } from "@thainanluiz/tssuper/math";

const lengths = [30, 45, 60, 90];

// A random index, from the first item to the last one
const index = randomInt({ min: 0, max: lengths.length - 1 });
console.log(`This round lasts ${lengths[index]} seconds`); // => This round lasts 60 seconds (30 to 90)
