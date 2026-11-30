// Import the delay module from "@thainanluiz/tssuper"
import { delay } from "@thainanluiz/tssuper";

// Destructure the delay module to obtain the fixedRepeater function
const { fixedRepeater } = delay;

// Simulate a request to a service that reports the status of a job: each
// request takes 700 milliseconds, and the job is done from the third check on.
// In real code, this could be a fetch() call.
async function fetchJobStatus(check: number): Promise<"pending" | "done"> {
  await new Promise((resolve) => setTimeout(resolve, 700));
  return check >= 3 ? "done" : "pending";
}

let checks = 0;
let done = false;
let lastStart = Date.now();

// Check the job every 500 milliseconds, at most 10 times. The callback is
// async, so the repeater waits for its promise before the next call: checks
// never overlap, even though each one takes longer than 500 milliseconds.
const { promise, cancel } = fixedRepeater({
  callback: async () => {
    const check = ++checks;
    const now = Date.now();
    const gap = Math.round((now - lastStart) / 100) * 100;
    const since = check === 1 ? "fixedRepeater was called" : `check ${check - 1}`;
    lastStart = now;

    const status = await fetchJobStatus(check);
    console.log(`Check ${check} started ~${gap} ms after ${since}: ${status}`);

    // Stop checking once the job is done
    if (status === "done") {
      done = true;
      cancel();
    }
  },
  ms: 500,
  times: 10,
});

// The promise resolves with the number of calls made, or rejects (and stops
// repeating) if a check throws or its promise rejects
promise
  .then((count) => {
    console.log(
      done
        ? `The job was done after ${count} checks.`
        : `The job was still pending after ${count} checks.`
    );
  })
  .catch((error) => {
    console.error("A check failed:", error);
  });

// Example output:
// Check 1 started ~500 ms after fixedRepeater was called: pending
// Check 2 started ~700 ms after check 1: pending
// Check 3 started ~700 ms after check 2: done
// The job was done after 3 checks.
// (Each check takes 700 milliseconds, longer than ms, so the next one starts as
// soon as the previous one finishes, not 500 milliseconds after it started)
