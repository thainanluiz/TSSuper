// Search as the user types, when the search can fail
import { debounce } from "@thainanluiz/tssuper/async";

// A stand-in for a request to a search service that is down
async function findProducts(text: string): Promise<string[]> {
  throw new Error(`The search service is down (searching for "${text}")`);
}

// The search runs from a timer, 300 ms after the last key, so nothing waits
// for it: without the try/catch, its error would be an unhandled rejection,
// which stops a Node.js process. Handle errors inside the callback
const search = debounce({
  callback: async (text: string) => {
    try {
      console.log(await findProducts(text));
    } catch (error) {
      console.log((error as Error).message); // => The search service is down (searching for "tss")
    }
  },
  ms: 300,
});

search("t");
setTimeout(() => search("tss"), 100);
