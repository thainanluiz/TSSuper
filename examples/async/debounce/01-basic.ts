// Search as the user types, but only once they stop typing for 300 ms
import { debounce } from "@thainanluiz/tssuper/async";

const start = Date.now();

const search = debounce({
  callback: (text: string) => console.log(`Searching for "${text}" at ${Date.now() - start} ms`),
  ms: 300,
});

// A stand-in for the input event of a search box: the user types "t", "ts"
// and "tss", one key every 100 ms, pauses, and types "tssu" and "tssup"
search("t");
setTimeout(() => search("ts"), 100);
setTimeout(() => search("tss"), 200);
setTimeout(() => search("tssu"), 1000);
setTimeout(() => search("tssup"), 1100);

// One search per pause, 300 ms after its last key, with the text of that key
//
// Example output:
// Searching for "tss" at ~500 ms
// Searching for "tssup" at ~1400 ms
