// Save a draft when the user pauses typing, and at least once a second while
// they type without pausing
import { debounce } from "@thainanluiz/tssuper/async";

const start = Date.now();

// Without maxWait, someone who never pauses for 500 ms would never be saved
const save = debounce({
  callback: (keys: number) => {
    console.log(`Saved ${keys} keys at ${Date.now() - start} ms`);
  },
  ms: 500,
  maxWait: 1000,
});

// A stand-in for the input event: 9 keys, one every 300 ms, then a pause
save(1);
for (let key = 2; key <= 9; key++) {
  setTimeout(() => save(key), (key - 1) * 300);
}

// Example output:
// Saved 4 keys at ~1000 ms
// Saved 7 keys at ~2000 ms
// Saved 9 keys at ~2900 ms
