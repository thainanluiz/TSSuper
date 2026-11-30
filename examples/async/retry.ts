// Import retry by name from the async module of "@thainanluiz/tssuper"
import { retry } from "@thainanluiz/tssuper/async";

async function main() {
  const start = Date.now();

  // A flaky service that fails twice, then answers. In an app, it could be a
  // request that times out now and then
  async function loadSettings(attempt: number) {
    console.log(`Attempt ${attempt} at ~${Date.now() - start} ms`);
    if (attempt < 3) throw new Error("Service unavailable");
    return { theme: "dark" };
  }

  // Up to 3 calls in total, waiting half a second after each failure
  const settings = await retry(loadSettings, { attempts: 3, delay: 500 });
  console.log("Theme:", settings.theme);

  // When every attempt fails, the promise rejects with the error of the last one
  try {
    await retry(
      (attempt) => {
        throw new Error(`Attempt ${attempt} failed`);
      },
      { attempts: 2 }
    );
  } catch (error) {
    console.log((error as Error).message);
  }

  // shouldRetry stops at an error that another attempt can't fix
  let calls = 0;
  try {
    await retry(
      () => {
        calls++;
        throw new TypeError("Invalid API key");
      },
      { attempts: 5, shouldRetry: (error) => !(error instanceof TypeError) }
    );
  } catch (error) {
    console.log(`Gave up after ${calls} call: ${(error as Error).message}`);
  }
}

main();

// Example output:
// Attempt 1 at ~0 ms
// Attempt 2 at ~500 ms
// Attempt 3 at ~1000 ms
// Theme: dark
// Attempt 2 failed
// Gave up after 1 call: Invalid API key
// (The times vary by a few milliseconds between runs)
