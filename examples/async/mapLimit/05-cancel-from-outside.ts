// Send a newsletter to 10 subscribers, 3 at a time, and stop when the user
// clicks "Cancel"
import { mapLimit } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

const subscribers = Array.from({ length: 10 }, (_, i) => `user${i + 1}@example.com`);
const sent: string[] = [];

// A stand-in for sending one email, which takes 100 milliseconds. It passes the
// signal on, so a send in progress stops when the user cancels
async function send(email: string, index: number, signal: AbortSignal) {
  await sleep(100, { signal });
  sent.push(email);
}

// A stand-in for the user clicking "Cancel" after 250 milliseconds
const controller = new AbortController();
setTimeout(() => controller.abort(new Error("Cancelled by the user")), 250);

try {
  await mapLimit({ items: subscribers, concurrency: 3, callback: send, signal: controller.signal });
} catch (error) {
  console.log((error as Error).message); // => Cancelled by the user
}
console.log(`Sent ${sent.length} of ${subscribers.length}`); // => Sent 6 of 10
