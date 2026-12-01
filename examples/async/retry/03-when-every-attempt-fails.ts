// Give up on a service that stays down, and show what went wrong
import { retry } from "@thainanluiz/tssuper/async";

// A stand-in for a request to a service that is down
async function loadOrders(attempt: number): Promise<string[]> {
  throw new Error(`Service down on attempt ${attempt}`);
}

try {
  await retry(loadOrders, { attempts: 3, delay: 200 });
} catch (error) {
  // The promise rejects with the error of the last attempt, as it came
  console.log((error as Error).message); // => Service down on attempt 3
}
