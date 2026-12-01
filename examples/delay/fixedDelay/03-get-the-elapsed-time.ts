// Tell how long the user took to click "Undo", out of the 10 seconds they had
import { fixedDelay } from "@thainanluiz/tssuper/delay";

// With returnElapsed, the promise resolves with the milliseconds waited, also
// when cancel() ends the wait early
const { promise, cancel } = fixedDelay({ ms: 10_000, returnElapsed: true });

// A stand-in for the user clicking "Undo" after 3 seconds
setTimeout(cancel, 3000);

const elapsed = await promise;
console.log(`Undone after ${Math.round(elapsed / 1000)} seconds`); // => Undone after 3 seconds
