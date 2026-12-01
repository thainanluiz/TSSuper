// Wait as long as a busy server asks before trying again, but never more than
// 2 seconds
import { fixedDelay } from "@thainanluiz/tssuper/delay";

// A stand-in for the "Retry-After" header of the server's answer, in seconds
const retryAfter = 30;

// breakAt ends the wait early: here, after 2 seconds instead of 30. A breakAt
// of ms or more changes nothing
const { promise } = fixedDelay({ ms: retryAfter * 1000, breakAt: 2000 });
await promise;
console.log("Trying again"); // => Trying again
