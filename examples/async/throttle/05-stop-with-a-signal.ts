// Show the progress of a download, and stop when the user cancels it
import { throttle } from "@thainanluiz/tssuper/async";

const controller = new AbortController();

const show = throttle({
  callback: (percent: number) => console.log(`${percent}%`),
  ms: 100,
  signal: controller.signal,
});

// A stand-in for the progress event of the download: 10% more every 30 ms
show(0);
for (let i = 1; i <= 9; i++) setTimeout(() => show(i * 10), i * 30);

// The user cancels at 250 ms: aborting drops the waiting progress, 80%, and
// the events that still come in do nothing
setTimeout(() => {
  controller.abort();
  console.log("Download cancelled");
}, 250);

// Example output:
// 0%
// 30%
// 60%
// Download cancelled
