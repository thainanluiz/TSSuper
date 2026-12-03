// Show how many items a saved shopping list has, from data that may be broken
import { isArray } from "@thainanluiz/tssuper/is";

// A stand-in for a value read from localStorage, which any code may have changed
const saved = '["milk", "eggs", "bread"]';

const list: unknown = JSON.parse(saved);

// isArray narrows list to unknown[]: an array, whose items are still unknown
if (isArray(list)) {
  console.log(`${list.length} items on the list`); // => 3 items on the list
} else {
  console.log("The saved list is broken");
}
