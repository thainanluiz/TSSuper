// Stop waiting for a report that was already started elsewhere, knowing that it
// can't be stopped from here
import { timeout } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for work that started before, without a signal: it takes 2 seconds
const report = sleep(2000).then(() => {
  console.log("The report finished anyway"); // => The report finished anyway
});

// A promise goes in as () => promise. timeout stops waiting for it after half
// a second, but it can't stop the work, which goes on
try {
  await timeout({ task: () => report, ms: 500 });
} catch (error) {
  console.log(`Stopped waiting: ${(error as Error).name}`); // => Stopped waiting: TimeoutError
}
await report;
