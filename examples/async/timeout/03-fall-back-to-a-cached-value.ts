// Show the latest exchange rate, or the cached one if the service takes more
// than 1 second
import { timeout } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

const cachedRate = 5.4;

// A stand-in for a request that is slow today: it takes 3 seconds
async function fetchRate(signal: AbortSignal) {
  await sleep(3000, { signal });
  return 5.45;
}

// Only a TimeoutError gives the cached value; any other error still throws
const rate = await timeout({ task: fetchRate, ms: 1000 }).catch((error: Error) => {
  if (error.name === "TimeoutError") return cachedRate;
  throw error;
});
console.log(`1 USD = ${rate} BRL`); // => 1 USD = 5.4 BRL
