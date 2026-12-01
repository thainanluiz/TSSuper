// Import timeout by name from the async module, and sleep from the delay module
import { timeout, type TaskSignal } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

async function main() {
  // A task that answers in time: its result comes through. The wait inside it
  // stands in for a request; in an app, it could be fetch(url, { signal })
  let start = Date.now();
  const answer = await timeout({
    task: async (signal) => {
      await sleep(300, { signal });
      return "fast answer";
    },
    ms: 1000,
  });
  console.log(`${answer} after ~${Date.now() - start} ms`);

  // A task that takes too long. When the time runs out, the promise rejects,
  // and the signal the task received aborts, so its own wait stops too
  start = Date.now();
  let taskSignal: TaskSignal | undefined;
  try {
    await timeout({
      task: async (signal) => {
        taskSignal = signal;
        await sleep(5000, { signal });
        return "slow answer";
      },
      ms: 1000,
    });
  } catch (error) {
    console.log(`${(error as Error).name} after ~${Date.now() - start} ms: ${(error as Error).message}`);
    console.log("Signal of the task aborted:", taskSignal?.aborted);
  }

  // A promise you already have can be passed as () => promise, but timeout
  // can't stop it: it stops waiting, and the work goes on
  const report = sleep(2000).then(() => console.log("The report finished anyway"));
  try {
    await timeout({ task: () => report, ms: 500 });
  } catch (error) {
    console.log("Stopped waiting:", (error as Error).name);
  }
  await report;
}

main();

// Example output:
// fast answer after ~300 ms
// TimeoutError after ~1000 ms: This operation timed out after 1000 ms
// Signal of the task aborted: true
// Stopped waiting: TimeoutError
// The report finished anyway
// (The times vary by a few milliseconds between runs)
