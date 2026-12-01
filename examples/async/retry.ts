// Load settings from a service that sometimes fails, trying up to 3 times
import { retry } from "@thainanluiz/tssuper/async";

// A stand-in for a request that fails on the first attempt
async function loadSettings(attempt: number) {
  if (attempt === 1) throw new Error("Service unavailable");
  return { theme: "dark" };
}

// After a failure, wait half a second and call it again
const settings = await retry(loadSettings, { attempts: 3, delay: 500 });
console.log(settings.theme); // => dark
