// Start a server on the port from the settings, which it can't start without
import { assert, isDefined } from "@thainanluiz/tssuper/is";

// A stand-in for the settings read from a file at startup
const settings = new Map([["port", 8080]]);

// A stand-in for starting the server, which needs a number
function listen(port: number) {
  console.log(`Listening on port ${port}`); // => Listening on port 8080
}

const port = settings.get("port");

// A missing port is a broken setup, not a case to handle: assert stops there
// with this message. After the call, TypeScript knows that port is a number
assert(isDefined(port), "The port setting is missing");

listen(port);
