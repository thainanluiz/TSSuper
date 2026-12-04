// Send the position of the mouse at most every 100 ms, send the last one at
// once when the mouse stops, and drop it when the mouse leaves the page
import { throttle } from "@thainanluiz/tssuper/async";

const start = Date.now();

const send = throttle({
  callback: (x: number) => console.log(`Sent x=${x} at ${Date.now() - start} ms`),
  ms: 100,
});

// A stand-in for the mousemove event
send(10); // runs at once
setTimeout(() => send(20), 30); // waits for the end of the 100 ms
setTimeout(() => {
  // The mouse stops: flush() sends the waiting position now, and the next
  // 100 ms count from here
  send.flush();
}, 60);
setTimeout(() => send(30), 100); // waits until 160 ms, 100 ms after the flush
setTimeout(() => {
  send(40);
  console.log(`Waiting: ${send.pending()}`);
  // The mouse leaves the page: cancel() drops the waiting position
  send.cancel();
  console.log(`Waiting: ${send.pending()}`);
}, 200);

// Example output:
// Sent x=10 at ~0 ms
// Sent x=20 at ~60 ms
// Sent x=30 at ~160 ms
// Waiting: true
// Waiting: false
