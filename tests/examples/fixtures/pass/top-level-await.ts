// Load the settings from a service that fails now and then: await at the top
// level, and imports from the root and from each module
import { math } from "@thainanluiz/tssuper";
import { retry } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";
import { round } from "@thainanluiz/tssuper/math";

// Stands in for a request: fails twice, then answers
let calls = 0;
async function loadSettings() {
  await sleep(100);
  calls++;
  if (calls < 3) throw new Error("Service unavailable");
  return { theme: "dark", scale: 1.25 };
}

const settings = await retry(loadSettings, { attempts: 3, delay: 500 });
console.log(settings); // => { theme: "dark", scale: 1.25 }
console.log(round(settings.scale, { decimalPlaces: 1 }), math.clamp(2, { max: 1 })); // => 1.3 1
