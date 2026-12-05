// Wait as long as a busy server asks before trying again, but never more than
// 2 seconds, and try again at once if the user clicks "Retry now"
import { fixedDelay } from "@thainanluiz/tssuper/delay";

// A stand-in for the "Retry-After" header of the server's answer, in seconds
const retryAfter = 30;

// breakAt ends the wait early: here, after 2 seconds instead of 30. A breakAt
// of ms or more changes nothing
const { promise, cancel } = fixedDelay({ ms: retryAfter * 1000, breakAt: 2000 });

// A stand-in for the user clicking "Retry now" after 1 second: cancel() ends
// the wait sooner still. Without a click, it would end at 2 seconds
setTimeout(cancel, 1000);

await promise;
console.log("Trying again"); // => Trying again

// sleep(Math.min(retryAfter * 1000, 2000)) would cap the wait too, but has no
// cancel() for the button
