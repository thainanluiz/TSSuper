// Wait a random 1 to 2 seconds before reconnecting, so that many clients that
// lost the connection at the same time don't all reconnect together
import { randomFloat } from "@thainanluiz/tssuper/math";
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for opening the connection again
async function reconnect() {
  console.log("Reconnected"); // => Reconnected
}

await sleep(randomFloat({ min: 1000, max: 2000 }));
await reconnect();
