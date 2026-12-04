// Search as the user types, but only once they stop typing for 300 ms
import { debounce } from "@thainanluiz/tssuper/async";

const start = Date.now();

const search = debounce({
  callback: (text: string) => {
    console.log(`Searching for "${text}" at ${Date.now() - start} ms`); // => Searching for "tss" at ~500 ms
  },
  ms: 300,
});

// A stand-in for the input event of a search box: the user types "t", "ts"
// and "tss", one key every 100 ms. Only the last one is searched, 300 ms after
// the last key
search("t");
setTimeout(() => search("ts"), 100);
setTimeout(() => search("tss"), 200);
