// Import the delay module from "@thainanluiz/tssuper"
import { delay } from "@thainanluiz/tssuper";

// Destructure the delay module to obtain the sleep function
const { sleep } = delay;

async function main() {
  // Wait half a second
  let start = Date.now();
  await sleep(500);
  console.log(`Slept for ~${Date.now() - start} milliseconds.`);

  // Start a 5-second wait that can be stopped early with an AbortController.
  // Here a timer aborts it after 1 second; in an app, it could be a Cancel
  // button or a request that was closed.
  const controller = new AbortController();
  setTimeout(() => controller.abort(new Error("The user cancelled")), 1000);

  start = Date.now();
  try {
    await sleep(5000, { signal: controller.signal });
    console.log("The wait ended normally.");
  } catch (error) {
    // The promise rejects with the reason passed to abort()
    console.log(`Aborted after ~${Date.now() - start} milliseconds: ${(error as Error).message}`);
  }

  // The signal stays aborted, so another wait with it rejects at once
  start = Date.now();
  try {
    await sleep(1000, { signal: controller.signal });
  } catch (error) {
    console.log(`Rejected after ~${Date.now() - start} milliseconds: ${(error as Error).message}`);
  }
}

main();

// Example output:
// Slept for ~500 milliseconds.
// Aborted after ~1000 milliseconds: The user cancelled
// Rejected after ~0 milliseconds: The user cancelled
// (The times vary by a few milliseconds between runs.
// Without the abort, the second wait would end after ~5000 milliseconds)
