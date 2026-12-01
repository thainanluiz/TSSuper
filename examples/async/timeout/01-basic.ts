// Load a sales report, but don't wait more than 2 seconds for it
import { timeout } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for a request that answers after half a second. timeout passes a
// signal to it, which it hands on, as fetch(url, { signal }) would take it
async function loadReport(signal: AbortSignal) {
  await sleep(500, { signal });
  return "Sales today: 42";
}

// The report arrives in time, so its result comes through
const report = await timeout({ task: loadReport, ms: 2000 });
console.log(report); // => Sales today: 42
