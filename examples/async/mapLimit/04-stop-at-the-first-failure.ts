// Upload files, 2 at a time, and stop as soon as one upload fails
import { mapLimit } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for an upload of half a second. mapLimit passes the item, its
// index and a signal, which aborts when another upload fails
async function upload(file: string, index: number, signal: AbortSignal) {
  console.log(`start ${file}`);
  if (file === "broken.txt") throw new Error(`Could not upload ${file}`);
  await sleep(500, { signal });
  console.log(`uploaded ${file}`);
}

// broken.txt fails right away: the promise rejects with its error, c.txt and
// d.txt never start, and the signal of a.txt aborts, so it stops too
try {
  await mapLimit({ items: ["a.txt", "broken.txt", "c.txt", "d.txt"], concurrency: 2, callback: upload });
} catch (error) {
  console.log((error as Error).message);
}

// Example output:
// start a.txt
// start broken.txt
// Could not upload broken.txt
