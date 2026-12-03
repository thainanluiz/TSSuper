// Send a newsletter to the contacts that have an email address
import { isNonNullable } from "@thainanluiz/tssuper/is";

// A stand-in for contacts from a database: a missing email is null in some
// rows and absent in others
const contacts: { name: string; email?: string | null }[] = [
  { name: "Ana", email: "ana@example.com" },
  { name: "Bruno", email: null },
  { name: "Carla" },
  { name: "Davi", email: "davi@example.com" },
];

// A stand-in for the mail service, which takes a list of addresses
function sendNewsletter(to: string[]) {
  console.log(`Sending to ${to.join(", ")}`); // => Sending to ana@example.com, davi@example.com
}

// filter(isNonNullable) drops both null and undefined: what is left are strings
sendNewsletter(contacts.map((contact) => contact.email).filter(isNonNullable));
