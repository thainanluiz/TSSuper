// Pause between two steps of a command-line tool
import { sleep } from "@thainanluiz/tssuper/delay";

console.log("Saving..."); // => Saving...

// Wait half a second: the promise resolves with nothing
await sleep(500);
console.log("Saved"); // => Saved
