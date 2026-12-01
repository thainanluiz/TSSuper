// Report the typical response time of a server, which one slow request
// shouldn't skew
import { median } from "@thainanluiz/tssuper/math";

const responseTimes = [120, 95, 3000, 110];
console.log(`Typical response: ${median(responseTimes)} ms`); // => Typical response: 115 ms

// The mean would be 831.25. median sorts a copy, so responseTimes doesn't change
