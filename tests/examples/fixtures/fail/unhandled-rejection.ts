// A rejected promise that nobody handles
// Fails: exited with code 1 (Math.random always 0)
import { sleep } from "@thainanluiz/tssuper/delay";

const controller = new AbortController();
void sleep(1000, { signal: controller.signal });
controller.abort(new Error("The user cancelled"));
console.log("after"); // => after
