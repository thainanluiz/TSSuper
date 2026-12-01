// Check every second whether a job is done, at most 10 times
import { fixedRepeater } from "@thainanluiz/tssuper/delay";

// A stand-in for a request to a service. Here, the job takes 2.5 seconds
const finishesAt = Date.now() + 2500;
async function isJobDone() {
  return Date.now() >= finishesAt;
}

// The callback is async: the repeater waits for its promise before the next
// call. Calling cancel() from inside it stops the checks, and counts that call
const { promise, cancel } = fixedRepeater({
  ms: 1000,
  times: 10,
  callback: async () => {
    if (await isJobDone()) cancel();
  },
});

console.log(`Done after ${await promise} checks`); // => Done after 3 checks
