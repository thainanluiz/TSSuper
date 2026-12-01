// Log the user out after 5 seconds of inactivity, unless they click "Stay"
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for the user clicking "Stay" after 1 second
const controller = new AbortController();
setTimeout(() => controller.abort(new Error("The user stayed")), 1000);

try {
  await sleep(5000, { signal: controller.signal });
  console.log("Logged out");
} catch (error) {
  // Aborting rejects the promise with the reason passed to abort()
  console.log((error as Error).message); // => The user stayed
}
