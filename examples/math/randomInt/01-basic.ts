// Roll a die for a board game
import { randomInt } from "@thainanluiz/tssuper/math";

// An integer from 1 to 6, both included
const roll = randomInt({ min: 1, max: 6 });
console.log(`You rolled a ${roll}`); // => You rolled a 4 (1 to 6)
