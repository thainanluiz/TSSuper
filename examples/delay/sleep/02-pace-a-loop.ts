// Send three messages to a chat service that accepts one message per second
import { sleep } from "@thainanluiz/tssuper/delay";

// A stand-in for a request to the chat service
async function send(text: string) {
  console.log(`sent: ${text}`);
}

// Wait a second after each message, so the next one isn't rejected
for (const text of ["Hello", "How are you?", "See you later"]) {
  await send(text);
  await sleep(1000);
}

// Example output:
// sent: Hello
// sent: How are you?
// sent: See you later
