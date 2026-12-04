// Show a notice for 5 seconds, then hide it. Closing the notice ends the wait
// early, with cancel(), and logging out drops it, with a signal
import { fixedDelay } from "@thainanluiz/tssuper/delay";

const session = new AbortController();

// The user closes the notice after 1 second. cancel() resolves the promise, so
// the code after the await hides the notice, as when the time runs out
const saved = fixedDelay({ ms: 5000, signal: session.signal });
setTimeout(saved.cancel, 1000);
await saved.promise;
console.log("Hid the notice: Draft saved"); // => Hid the notice: Draft saved

// The user logs out while the next notice shows. Aborting the signal rejects
// the promise with its reason, so the code after the await doesn't run
const update = fixedDelay({ ms: 5000, signal: session.signal });
setTimeout(() => session.abort(new Error("Logged out")), 1000);

try {
  await update.promise;
  console.log("Hid the notice: New version available");
} catch (error) {
  console.log(`Stopped: ${(error as Error).message}`); // => Stopped: Logged out
}
