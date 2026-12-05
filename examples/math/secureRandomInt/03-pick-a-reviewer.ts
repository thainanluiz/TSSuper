// Assign a random reviewer to a contest entry, so that no one can predict, or
// arrange, who reviews it
import { secureRandomInt } from "@thainanluiz/tssuper/math";

const reviewers = ["Ana", "Bruno", "Carla", "Davi", "Elisa"];

// A stand-in for saving the assignment. In real code, this would update the
// entry in the database and notify the reviewer
const assignments = new Map<string, string>();
const assignReviewer = (entry: string, reviewer: string) => assignments.set(entry, reviewer);

// The same props as randomInt: here, a random index of the list, so
// reviewers[index] is always a name
const index = secureRandomInt({ min: 0, max: reviewers.length - 1 });
assignReviewer("entry-1042", reviewers[index]!);

// The entrant isn't told who reviews the entry
console.log("Your entry has a reviewer"); // => Your entry has a reviewer

// For tokens, keys or session IDs, use crypto.randomUUID(): one integer has at
// most 53 bits of randomness
