// Send an email to one address or to a list of addresses
import { isArray } from "@thainanluiz/tssuper/is";

// A stand-in for sending one email
function send(address: string, subject: string) {
  console.log(`To ${address}: ${subject}`);
}

// to is a readonly list, so callers can pass a list they don't want changed
function sendEmail(to: string | readonly string[], subject: string) {
  // isArray narrows to to readonly string[] here and to string in the else
  // branch. Array.isArray would leave the else branch as the whole union
  const addresses = isArray(to) ? to : [to];
  for (const address of addresses) send(address, subject);
}

const team = ["ana@example.com", "bruno@example.com"] as const;

sendEmail("davi@example.com", "Welcome");
sendEmail(team, "Weekly report");

// Example output:
// To davi@example.com: Welcome
// To ana@example.com: Weekly report
// To bruno@example.com: Weekly report
