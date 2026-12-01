// Draw the winner of a raffle with 250 tickets. People could gain by predicting
// the draw, so it must not come from Math.random()
import { secureRandomInt } from "@thainanluiz/tssuper/math";

// Every ticket from 1 to 250 is equally likely
const winner = secureRandomInt({ min: 1, max: 250 });
console.log(`Ticket ${winner} wins`); // => Ticket 42 wins (1 to 250)
