// Load settings from a service that sometimes fails: retry calls it again
// after a failure, up to 3 times in total
import { retry } from "@thainanluiz/tssuper/async";

// A stand-in for a request that fails on the first attempt. retry passes the
// number of the attempt, starting at 1
async function loadSettings(attempt: number) {
  if (attempt === 1) throw new Error("Service unavailable");
  return { theme: "dark" };
}

const settings = await retry(loadSettings);
console.log(settings.theme); // => dark
