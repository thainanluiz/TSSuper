// A sequence, documented as a block, so the order of the lines is checked
import { sleep } from "@thainanluiz/tssuper/delay";

setTimeout(() => console.log("second"), 200);
console.log("first");
await sleep(500);
console.log("third");

// Example output:
// first
// second
// third
// (Notes in parentheses are not compared)
