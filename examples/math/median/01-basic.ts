// Report the typical response time of a server. median is deprecated since
// 0.2.3: with an even number of values, it takes the midpoint of their binary
// values, which surprises with decimal values typed by people (see
// 05-midpoint-of-decimal-values.ts). Version 0.3.0 replaces it.
import { median } from "@thainanluiz/tssuper/math";

const responseTimes = [120, 95, 3000, 110];
console.log(`Typical response: ${median(responseTimes)} ms`); // => Typical response: 115 ms
