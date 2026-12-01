// Send a 6-digit verification code. It must be hard to guess, so it comes from
// crypto.getRandomValues() instead of Math.random()
import { secureRandomInt } from "@thainanluiz/tssuper/math";

const code = String(secureRandomInt({ min: 0, max: 999_999 })).padStart(6, "0");
console.log(`Your code is ${code}`); // => Your code is 048213 (000000 to 999999)
