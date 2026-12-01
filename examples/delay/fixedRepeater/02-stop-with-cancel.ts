// Ring every second until the user answers the call, for at most 30 rings
import { fixedRepeater } from "@thainanluiz/tssuper/delay";

const { promise, cancel } = fixedRepeater({
  callback: () => console.log("ring"), // => ring
  ms: 1000,
  times: 30,
});

// A stand-in for the user answering after 2.5 seconds
setTimeout(cancel, 2500);

// cancel() resolves the promise with the number of calls made
console.log(`Answered after ${await promise} rings`); // => Answered after 2 rings
