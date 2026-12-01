// Stop an upload that takes too long, so it doesn't keep sending data in the
// background after the app has given up on it
import { timeout } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for an upload of 5 seconds. When the time runs out, the signal it
// received aborts, with the TimeoutError as its reason, and the upload stops
async function upload(signal: AbortSignal) {
  signal.addEventListener("abort", () => {
    console.log(`Upload stopped: ${signal.reason.message}`); // => Upload stopped: This operation timed out after 1000 ms
  });
  await sleep(5000, { signal });
}

try {
  await timeout({ task: upload, ms: 1000 });
} catch (error) {
  console.log((error as Error).name); // => TimeoutError
}
