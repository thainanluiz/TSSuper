// Pay once when the user clicks "Pay", even if they click it three times
import { debounce } from "@thainanluiz/tssuper/async";

const start = Date.now();

// leading runs the first click at once; trailing: false drops the clicks that
// follow it, until a pause of 1000 ms without clicks
const pay = debounce({
  callback: () => console.log(`Paying, at ${Date.now() - start} ms`),
  ms: 1000,
  leading: true,
  trailing: false,
});

// A stand-in for the click event: three quick clicks, then one more after a
// pause of more than a second, which pays again
pay();
for (const time of [150, 300, 2000]) setTimeout(pay, time);

// Example output:
// Paying, at ~0 ms
// Paying, at ~2000 ms
