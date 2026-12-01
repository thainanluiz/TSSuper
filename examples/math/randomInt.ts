// Roll a die for a board game
import { randomInt } from "@thainanluiz/tssuper/math";

const roll = randomInt({ min: 1, max: 6 });
console.log(`You rolled a ${roll}`); // => You rolled a 4 (1 to 6)

// randomInt uses Math.random(), so it isn't for anything that must be hard to
// guess, such as a verification code: use secureRandomInt for that
