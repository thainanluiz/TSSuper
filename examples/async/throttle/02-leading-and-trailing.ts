// See what leading and trailing change, on the scroll events of 01-basic.ts
import { throttle } from "@thainanluiz/tssuper/async";

const start = Date.now();
const log = (name: string) => (y: number) => console.log(`${name}: ${y} px at ${Date.now() - start} ms`);

// trailing: false drops the events that come within 200 ms of a run, so the
// last position may never run
const withoutTrailing = throttle({ callback: log("trailing: false"), ms: 200, trailing: false });

// leading: false doesn't run the first event at once: it waits 200 ms
const withoutLeading = throttle({ callback: log("leading: false"), ms: 200, leading: false });

// A stand-in for the scroll event: one every 60 ms, 100 px further each time
const scroll = (y: number) => {
  withoutTrailing(y);
  withoutLeading(y);
};
scroll(0);
for (let i = 1; i <= 8; i++) setTimeout(() => scroll(i * 100), i * 60);

// Example output:
// trailing: false: 0 px at ~0 ms
// leading: false: 300 px at ~200 ms
// trailing: false: 400 px at ~240 ms
// leading: false: 600 px at ~400 ms
// trailing: false: 800 px at ~480 ms
// leading: false: 800 px at ~600 ms
