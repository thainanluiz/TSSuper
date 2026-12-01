// Assign a random reviewer to a contest entry, so that no one can predict, or
// arrange, who reviews it
import { secureRandomInt } from "@thainanluiz/tssuper/math";

const reviewers = ["Ana", "Bruno", "Carla", "Davi", "Elisa"];

// The same props as randomInt: here, a random index of the list
const index = secureRandomInt({ min: 0, max: reviewers.length - 1 });
console.log(`Reviewer number ${index + 1}`); // => Reviewer number 3 (1 to 5)

// The name itself is reviewers[index]. For tokens, keys or session IDs, use
// crypto.randomUUID(): one integer has at most 53 bits of randomness
