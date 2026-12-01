// Retry a request when the server fails (status 500 and above), but not when
// the request itself is wrong, such as a "404 Not Found": sending it again
// wouldn't help
import { retry } from "@thainanluiz/tssuper/async";

// A stand-in for a request for a user that doesn't exist
async function getUser(attempt: number) {
  console.log(`Request ${attempt}`); // => Request 1
  throw Object.assign(new Error("Not found"), { status: 404 });
}

// shouldRetry gets each error: returning false stops at once, with that error
const isServerError = (error: unknown) => ((error as { status?: number }).status ?? 500) >= 500;

try {
  await retry(getUser, { attempts: 5, shouldRetry: isServerError });
} catch (error) {
  console.log((error as Error).message); // => Not found
}
