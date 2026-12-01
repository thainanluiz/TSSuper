// Show the next slide every 2 seconds, and stop the slideshow when the user
// leaves the page
import { fixedRepeater } from "@thainanluiz/tssuper/delay";

// A stand-in for the user leaving the page after 5 seconds
const page = new AbortController();
setTimeout(() => page.abort(new Error("Page closed")), 5000);

// Unlike cancel(), which resolves the promise, aborting the signal rejects it
// with the reason
const { promise } = fixedRepeater({
  callback: () => console.log("next slide"), // => next slide
  ms: 2000,
  times: 10,
  signal: page.signal,
});

try {
  await promise;
} catch (error) {
  console.log(`Stopped: ${(error as Error).message}`); // => Stopped: Page closed
}
