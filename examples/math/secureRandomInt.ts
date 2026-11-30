// Import the math module from "@thainanluiz/tssuper"
import { math } from "@thainanluiz/tssuper";

// Destructure the math module to obtain the secureRandomInt function
const { secureRandomInt } = math;

// A 6-digit verification code, from 000000 to 999999. Someone who could predict
// it could use it, so it is drawn from crypto.getRandomValues(), not Math.random()
const code = String(secureRandomInt({ min: 0, max: 999_999 })).padStart(6, "0");
console.log("Code length:", code.length);
console.log("Only digits:", /^\d{6}$/.test(code));

// The winner of a raffle among 250 tickets, numbered from 1 to 250
const ticket = secureRandomInt({ min: 1, max: 250 });
console.log("Ticket in range:", Number.isSafeInteger(ticket) && ticket >= 1 && ticket <= 250);

// The props are checked as in randomInt: max defaults to 10, so { min: 15 } throws
try {
  secureRandomInt({ min: 15 });
} catch (error) {
  console.log(error instanceof RangeError);
  console.log((error as Error).message);
}

// Example output:
// Code length: 6
// Only digits: true
// Ticket in range: true
// true
// min must be less than or equal to max (max defaults to 10)
// (The code and the ticket change each time you run the script, so the example
// prints only facts about them. Add console.log(code, ticket) to see them)
