// Print a tick every second, 3 times. A line that prints more than once
// prints the same text each time; the count comes from another line
import { fixedRepeater } from "@thainanluiz/tssuper/delay";

const { promise } = fixedRepeater({ callback: () => console.log("Tick"), ms: 1000, times: 3 }); // => Tick
console.log(await promise); // => 3
