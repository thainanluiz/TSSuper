// Report the typical response time of a server
import { median } from "@thainanluiz/tssuper/math";

const responseTimes = [120, 95, 3000, 110];
console.log(`Typical response: ${median(responseTimes)} ms`); // => Typical response: 115 ms
