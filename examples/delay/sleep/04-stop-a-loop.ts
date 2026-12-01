// Check for new messages every second, until the user leaves the page
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for the user leaving the page after 3.5 seconds
const controller = new AbortController();
setTimeout(() => controller.abort(), 3500);

// The loop has no exit of its own: the abort ends it at the next wait, which
// rejects, instead of letting it run on
try {
  for (;;) {
    console.log("checking"); // => checking
    await sleep(1000, { signal: controller.signal });
  }
} catch (error) {
  // abort() without a reason gives a DOMException named AbortError
  console.log((error as Error).name); // => AbortError
}
