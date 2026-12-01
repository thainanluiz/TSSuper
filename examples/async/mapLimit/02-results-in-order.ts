// Look up the prices of a shopping list. Some lookups take longer than others,
// but the prices come back in the order of the list
import { mapLimit } from "@thainanluiz/tssuper/async";
import { sleep } from "@thainanluiz/tssuper/delay";

const lookupTimes: Record<string, number> = { apples: 300, bread: 100, milk: 200 };
const prices: Record<string, number> = { apples: 3.5, bread: 7.25, milk: 4.1 };

// A stand-in for a request to a price service. Here, "apples" answers last
async function getPrice(item: string) {
  await sleep(lookupTimes[item] ?? 0);
  return prices[item];
}

const list = ["apples", "bread", "milk"];
const result = await mapLimit({ items: list, concurrency: 3, callback: getPrice });
console.log(result); // => [3.5, 7.25, 4.1]
