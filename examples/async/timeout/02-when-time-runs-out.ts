// Give a slow service 1 second to answer, and show a message instead of waiting
import { timeout } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for a request that takes 5 seconds
async function loadReport(signal: AbortSignal) {
  await sleep(5000, { signal });
  return "Sales today: 42";
}

try {
  await timeout({ task: loadReport, ms: 1000 });
} catch (error) {
  // An Error named TimeoutError: the same name as the error of AbortSignal.timeout().
  // Other errors, such as a failed request, go on
  if ((error as Error).name === "TimeoutError") {
    console.log("The service took too long"); // => The service took too long
  } else {
    throw error;
  }
}
