// Export data with a time limit of 10 seconds, and let the user cancel it
// before that with a "Cancel" button
import { timeout } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for an export that takes 3 seconds
async function exportData(signal: AbortSignal) {
  await sleep(3000, { signal });
  return "export.csv";
}

// A stand-in for the user clicking "Cancel" after half a second
const controller = new AbortController();
setTimeout(() => controller.abort(new Error("Cancelled by the user")), 500);

// Aborting the signal rejects the promise with its reason, and aborts the
// signal of the task with it, so the export stops too
try {
  await timeout({ task: exportData, ms: 10_000, signal: controller.signal });
} catch (error) {
  console.log((error as Error).message); // => Cancelled by the user
}
