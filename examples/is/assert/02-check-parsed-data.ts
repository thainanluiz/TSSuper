// Read the settings of an app from a JSON file, which must have a name and a port
import { assert, isPlainObject } from "@thainanluiz/tssuper/is";

// A stand-in for the contents of settings.json
const text = '{ "name": "shop", "port": 8080 }';

// A stand-in for starting the server, which needs a number
function listen(name: string, port: number) {
  console.log(`${name} is listening on port ${port}`); // => shop is listening on port 8080
}

const settings: unknown = JSON.parse(text);

// Each assert narrows the type for the lines after it, without nested ifs
assert(isPlainObject(settings), "settings.json must hold an object");
assert(typeof settings.name === "string", "settings.json: name must be a string");
assert(typeof settings.port === "number", "settings.json: port must be a number");

listen(settings.name, settings.port);
