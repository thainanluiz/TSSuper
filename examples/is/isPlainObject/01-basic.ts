// Read the event of a webhook, whose body must be a JSON object
import { isPlainObject } from "@thainanluiz/tssuper/is";

// A stand-in for the bodies of three requests. An object, a list and null are
// all valid JSON, and typeof says "object" for each of them
const bodies = ['{ "event": "payment.created" }', '["payment.created"]', "null"];

for (const text of bodies) {
  const body: unknown = JSON.parse(text);
  // isPlainObject narrows body to an object whose fields can be read
  if (isPlainObject(body)) {
    console.log(`Event: ${String(body.event)}`);
  } else {
    console.log("Ignored: the body isn't an object");
  }
}

// Example output:
// Event: payment.created
// Ignored: the body isn't an object
// Ignored: the body isn't an object
