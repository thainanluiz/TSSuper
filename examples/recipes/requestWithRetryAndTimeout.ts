// Load a page from a service that sometimes hangs: up to 3 attempts, each with
// 2 seconds to answer, and a way to give up on all of them at once
import { retry, timeout } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for fetch(url, { signal }): it hangs on the first attempt, then
// answers at once. It passes the signal on, so the hung attempt stops
async function fetchPage(url: string, attempt: number, signal: AbortSignal) {
  if (attempt === 1) await sleep(60_000, { signal });
  return `<h1>${url}</h1>`;
}

// Abort this controller to give up, for example when the user leaves the page
const controller = new AbortController();

// Each attempt gets its own time limit. A TimeoutError counts as a failure, so
// retry waits half a second and tries again. retry passes each attempt a
// signal, and timeout takes it, so aborting the controller stops everything
const page = await retry(
  (attempt, signal) =>
    timeout({ task: (taskSignal) => fetchPage("/home", attempt, taskSignal), ms: 2000, signal }),
  { attempts: 3, delay: 500, signal: controller.signal },
);
console.log(page); // => <h1>/home</h1>
