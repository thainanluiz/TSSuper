// Show an "Undo" button for 5 seconds; clicking it ends the wait early
import { fixedDelay } from "@thainanluiz/tssuper/delay";

// fixedDelay returns the promise of the wait and a cancel function. To only
// wait, sleep is simpler
const { promise, cancel } = fixedDelay({ ms: 5000 });

// A stand-in for the user clicking "Undo" after 1 second
setTimeout(cancel, 1000);

// cancel() resolves the promise, without an error, as if the time had run out
await promise;
console.log("The Undo button is gone"); // => The Undo button is gone
