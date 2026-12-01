// Sync files every second, and stop at the first sync that fails
import { fixedRepeater } from "@thainanluiz/tssuper/delay";

// A stand-in for a sync: the third one fails because the disk is full
let syncs = 0;
function sync() {
  syncs++;
  if (syncs === 3) throw new Error("Disk full");
  console.log(`sync ${syncs} done`);
}

// A callback that throws, or returns a promise that rejects, stops the
// repetitions, and the promise rejects with that error
const { promise } = fixedRepeater({ callback: sync, ms: 1000, times: 10 });

try {
  await promise;
} catch (error) {
  console.log(`Stopped: ${(error as Error).message}`);
}

// Example output:
// sync 1 done
// sync 2 done
// Stopped: Disk full
