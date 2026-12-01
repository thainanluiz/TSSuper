// Give a slow service 1 second to answer, and show a message instead of waiting
import { timeout } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for a request that takes 5 seconds. It passes the signal on, as
// fetch(url, { signal }) would, so it stops when the time runs out
async function loadReport(signal: AbortSignal) {
  await sleep(5000, { signal });
  return "report";
}

try {
  await timeout({ task: loadReport, ms: 1000 });
} catch (error) {
  if ((error as Error).name === "TimeoutError") {
    console.log("The service took too long"); // => The service took too long
  }
}
