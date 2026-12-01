// A 6-digit verification code. crypto gives zeros here, so the range in the
// comment is what bounds the value
import { secureRandomInt } from "@thainanluiz/tssuper/math";

const code = String(secureRandomInt({ min: 0, max: 999_999 })).padStart(6, "0");
console.log(code); // => 048213 (000000 to 999999)
console.log("Ticket:", secureRandomInt({ min: 1, max: 250 })); // => Ticket: 137 (1 to 250)
