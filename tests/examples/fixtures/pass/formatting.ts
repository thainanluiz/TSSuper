// Download a few files, at most 2 at a time. Arrays and objects are written
// on one line, as in code, whatever the spacing and quotes Node.js prints
import { mapLimit } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

// Stands in for a download: waits, then returns the size
async function download(name: string, signal: AbortSignal) {
  await sleep(100, { signal });
  return name.length * 100;
}

const sizes = await mapLimit({
  items: ["a.txt", "notes.md", "photo.jpeg"],
  concurrency: 2,
  callback: (name, _index, signal) => download(name, signal),
});
console.log(sizes); // => [500, 800, 1000]
console.log(["a.txt", "can't"]); // => ['a.txt', "can't"]
console.log(Array.from({ length: 30 }, (_, i) => i)); // => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]
