// Resize photos at most 2 at a time, so the computer stays responsive
import { mapLimit } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for resizing a photo: a bigger photo takes longer
async function resize(photo: { name: string; ms: number }) {
  console.log(`start ${photo.name}`);
  await sleep(photo.ms);
  console.log(`done ${photo.name}`);
}

// The first 2 photos start at once. Each time one is done, the next one starts,
// so never more than 2 are between their "start" and their "done"
const photos = [
  { name: "a.jpg", ms: 300 },
  { name: "b.jpg", ms: 100 },
  { name: "c.jpg", ms: 150 },
  { name: "d.jpg", ms: 100 },
];
await mapLimit({ items: photos, concurrency: 2, callback: resize });

// Example output:
// start a.jpg
// start b.jpg
// done b.jpg
// start c.jpg
// done c.jpg
// start d.jpg
// done a.jpg
// done d.jpg
