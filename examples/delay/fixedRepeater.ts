// Count down from 3 before a launch, one number per second
import { fixedRepeater } from "@thainanluiz/tssuper/delay";

let count = 3;
const { promise } = fixedRepeater({
  callback: () => console.log(count--),
  ms: 1000,
  times: 3,
});

await promise;
console.log("Liftoff!");

// Example output:
// 3
// 2
// 1
// Liftoff!
