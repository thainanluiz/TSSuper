// Keep a draft for 5 seconds before discarding it. "Keep" ends the wait as a
// normal outcome, with cancel(); logging out drops it, with a signal
import { fixedDelay } from "@thainanluiz/tssuper/delay";

// A stand-in for the user logging out after 1 second
const session = new AbortController();
setTimeout(() => session.abort(new Error("Logged out")), 1000);

// cancel() would resolve the promise; aborting the signal rejects it with the
// reason, so the code after the await doesn't run
const { promise } = fixedDelay({ ms: 5000, signal: session.signal });

try {
  await promise;
  console.log("Draft discarded");
} catch (error) {
  console.log(`Stopped: ${(error as Error).message}`); // => Stopped: Logged out
}
