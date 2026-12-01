// Wait at most 1 second: AbortSignal.timeout runs on the virtual clock too
import { sleep } from "@thainanluiz/tssuper/delay";

const start = Date.now();
try {
  await sleep(5000, { signal: AbortSignal.timeout(1000) });
} catch (error) {
  console.log((error as Error).name, Date.now() - start); // => TimeoutError 1000
  console.log((error as Error).message); // => The operation was aborted due to timeout
}

// Like the real one, a timeout nobody waits for doesn't keep the example
// running, so this listener never prints
AbortSignal.timeout(60_000).addEventListener("abort", () => console.log("aborted"));
