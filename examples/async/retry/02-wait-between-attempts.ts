// Connect to a database that takes a few seconds to start: try once a second,
// up to 5 times
import { retry } from "@thainanluiz/tssuper/async";

// A stand-in for opening a connection. Here, the database is ready after
// 2.5 seconds
const readyAt = Date.now() + 2500;
async function connect(attempt: number) {
  if (Date.now() < readyAt) throw new Error("Not ready yet");
  return `Connected on attempt ${attempt}`;
}

// After each failure, wait 1 second before the next attempt: attempts 1, 2
// and 3 come too early, at 0, 1 and 2 seconds
const message = await retry(connect, { attempts: 5, delay: 1000 });
console.log(message); // => Connected on attempt 4
