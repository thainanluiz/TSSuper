// Back up a folder every half second. A backup takes longer than that, but two
// backups never run at the same time
import { fixedRepeater, sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for a backup that takes 700 milliseconds
let backups = 0;
async function backUp() {
  const n = ++backups;
  console.log(`backup ${n} started`);
  await sleep(700);
  console.log(`backup ${n} finished`);
}

// The repeater waits for the promise of each call: the next backup starts as
// soon as the previous one finishes, at about 500, 1200 and 1900 ms
const { promise } = fixedRepeater({ callback: backUp, ms: 500, times: 3 });
await promise;

// Example output:
// backup 1 started
// backup 1 finished
// backup 2 started
// backup 2 finished
// backup 3 started
// backup 3 finished
