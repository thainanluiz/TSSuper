// Add up the scores of a saved game, written by an older version that saved one as text
import { isArray } from "@thainanluiz/tssuper/is";

// A stand-in for the scores read from the save file
const scores: unknown = JSON.parse('[120, "80", 95]');

let total = 0;

if (isArray(scores)) {
  for (const score of scores) {
    // Each score is unknown, so TypeScript requires a check before adding it.
    // With Array.isArray, scores would be any[]: total += score would compile,
    // and "80" would turn the total into the text "12080"
    if (typeof score === "number") {
      total += score;
    } else {
      console.log(`Skipped a score that isn't a number: ${JSON.stringify(score)}`);
    }
  }
}

console.log(`Total: ${total}`);

// Example output:
// Skipped a score that isn't a number: "80"
// Total: 215
