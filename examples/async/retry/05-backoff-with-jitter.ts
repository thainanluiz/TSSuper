// Reconnect to a server with exponential backoff and full jitter, so that many
// clients that lost the connection at the same time don't all retry together
import { retry } from "@thainanluiz/tssuper/async";

// A stand-in for opening a connection: it fails on the first two attempts
async function connect(attempt: number) {
  if (attempt <= 2) throw new Error("Connection refused");
  return "connected";
}

// delay can be a function of the attempt that failed and its error. Here, after
// each failure, wait a random time of up to 200, 400, 800... milliseconds,
// never more than 5 seconds: the limit doubles with each attempt
const status = await retry(connect, {
  attempts: 5,
  delay: ({ attempt }) => Math.random() * Math.min(100 * 2 ** attempt, 5000),
});
console.log(status); // => connected
