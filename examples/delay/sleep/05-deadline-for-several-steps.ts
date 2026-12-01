// Play an intro of three steps, but skip the rest of it if it takes more than
// 1.5 seconds in total
import { sleep } from "@thainanluiz/tssuper/delay";

// AbortSignal.timeout gives one deadline that every wait shares
const deadline = AbortSignal.timeout(1500);

try {
  for (const step of ["logo", "title", "menu"]) {
    console.log(`show ${step}`);
    await sleep(1000, { signal: deadline });
  }
} catch (error) {
  // The deadline came during the second wait: it rejects with a TimeoutError
  console.log(`skipped: ${(error as Error).name}`);
}

// Example output:
// show logo
// show title
// skipped: TimeoutError
