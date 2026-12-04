// Update a "back to top" button while the user scrolls, at most once every
// 200 ms instead of on every scroll event
import { throttle } from "@thainanluiz/tssuper/async";

const start = Date.now();

const update = throttle({
  callback: (y: number) => console.log(`Scrolled to ${y} px at ${Date.now() - start} ms`),
  ms: 200,
});

// A stand-in for the scroll event: one every 60 ms, 100 px further each time
update(0);
for (let i = 1; i <= 8; i++) setTimeout(() => update(i * 100), i * 60);

// The first event runs at once, then one every 200 ms while the scrolling goes
// on, and the last position runs at the end
//
// Example output:
// Scrolled to 0 px at ~0 ms
// Scrolled to 300 px at ~200 ms
// Scrolled to 600 px at ~400 ms
// Scrolled to 800 px at ~600 ms
