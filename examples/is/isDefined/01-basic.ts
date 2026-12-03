// Show the names of the users in a list of ids, skipping the ids no user has
import { isDefined } from "@thainanluiz/tssuper/is";

// A stand-in for the users loaded from a database, by id
const users = new Map([
  [1, { name: "Ana" }],
  [2, { name: "Bruno" }],
  [4, { name: "Davi" }],
]);

const ids = [1, 2, 3, 4];

// users.get gives undefined for id 3. filter(isDefined) drops it, and
// TypeScript knows that what is left are users
const found = ids.map((id) => users.get(id)).filter(isDefined);

console.log(found.map((user) => user.name).join(", ")); // => Ana, Bruno, Davi
