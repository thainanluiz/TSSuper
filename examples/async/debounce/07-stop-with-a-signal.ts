// Stop searching when the search box leaves the screen, as when the user goes
// to another page of a single-page app
import { debounce } from "@thainanluiz/tssuper/async";

const controller = new AbortController();

const search = debounce({
  callback: (text: string) => console.log(`Searching for "${text}"`),
  ms: 300,
  signal: controller.signal,
});

search("tss");

// The search box leaves the screen: aborting drops the waiting search...
controller.abort();

// ...and turns the function off for good: later calls do nothing
search("tssuper");
console.log(search.pending()); // => false

setTimeout(() => console.log("Nothing was searched"), 1000); // => Nothing was searched
