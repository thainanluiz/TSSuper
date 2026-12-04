// Refresh a list at most once a second, however fast the user clicks "Refresh"
import { throttle } from "@thainanluiz/tssuper/async";

const start = Date.now();
let clicks = 0;

// trailing: false drops the clicks that come within a second of a refresh,
// instead of refreshing once more at the end
const refresh = throttle({
  callback: () => console.log(`Refreshed at ${Date.now() - start} ms`),
  ms: 1000,
  trailing: false,
});

const onClick = () => {
  clicks++;
  refresh();
};

// A stand-in for the click event: a click every 150 ms for 2.4 seconds
onClick();
for (let i = 1; i <= 16; i++) setTimeout(onClick, i * 150);
setTimeout(() => console.log(`${clicks} clicks`), 3000);

// A debounce with leading: true and trailing: false would refresh only once, at
// the first click, because the clicks never pause for a second (see debounce/03)
//
// Example output:
// Refreshed at ~0 ms
// Refreshed at ~1050 ms
// Refreshed at ~2100 ms
// 17 clicks
