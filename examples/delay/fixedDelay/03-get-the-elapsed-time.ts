// Tell how long the user took to click "Undo", out of the 10 seconds they had
import { fixedDelay } from "@thainanluiz/tssuper/delay";

// With returnElapsed, the promise resolves with the milliseconds waited, also
// when cancel() ends the wait early
const { promise, cancel } = fixedDelay({ ms: 10_000, returnElapsed: true });

// A stand-in for the user clicking "Undo" after 3 seconds
setTimeout(cancel, 3000);

// The promise also resolves when the 10 seconds run out without a click
const elapsed = await promise;
const message = elapsed < 10_000 ? `Undone after ${Math.round(elapsed / 1000)} seconds` : "Time to undo ran out";
console.log(message); // => Undone after 3 seconds
