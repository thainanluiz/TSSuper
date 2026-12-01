// Import mapLimit by name from the async module, and sleep from the delay module
import { mapLimit, type TaskSignal } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

async function main() {
  const start = Date.now();
  const at = () => `~${Date.now() - start} ms`;

  // Four downloads of different lengths, at most 2 at a time. The waits stand
  // in for requests; in an app, they could be fetch(url, { signal })
  const files = [
    { name: "a.txt", ms: 300 },
    { name: "b.txt", ms: 100 },
    { name: "c.txt", ms: 150 },
    { name: "d.txt", ms: 100 },
  ];
  let running = 0;
  let mostAtOnce = 0;
  const sizes = await mapLimit({
    items: files,
    concurrency: 2,
    callback: async (file, index, signal) => {
      running++;
      mostAtOnce = Math.max(mostAtOnce, running);
      console.log(`start ${file.name} at ${at()}`);
      await sleep(file.ms, { signal });
      running--;
      console.log(`done ${file.name} at ${at()}`);
      return file.ms * 10;
    },
  });
  console.log("At most at once:", mostAtOnce);

  // The results come in the order of the items, not in the order they finished
  console.log("Sizes:", sizes.join(", "));

  // The first failure rejects the promise, and no other item starts. The
  // signal of the calls still running aborts, so their work stops too
  const started: number[] = [];
  let firstSignal: TaskSignal | undefined;
  try {
    await mapLimit({
      items: ["ok", "broken", "ok", "ok"],
      concurrency: 2,
      callback: async (item, index, signal) => {
        started.push(index);
        firstSignal ??= signal;
        if (item === "broken") throw new Error(`Item ${index} is broken`);
        await sleep(500, { signal });
        return item;
      },
    });
  } catch (error) {
    console.log((error as Error).message);
  }
  console.log("Started:", started.join(", "));
  console.log("Signal of item 0 aborted:", firstSignal?.aborted);
}

main();

// Example output:
// start a.txt at ~0 ms
// start b.txt at ~0 ms
// done b.txt at ~100 ms
// start c.txt at ~100 ms
// done c.txt at ~250 ms
// start d.txt at ~250 ms
// done a.txt at ~300 ms
// done d.txt at ~350 ms
// At most at once: 2
// Sizes: 3000, 1000, 1500, 1000
// Item 1 is broken
// Started: 0, 1
// Signal of item 0 aborted: true
// (The times vary by a few milliseconds between runs)
