// Save a draft as JSON, refusing objects that JSON.stringify would write as {}
import { isPlainObject } from "@thainanluiz/tssuper/is";

function saveDraft(draft: object) {
  // A Map, a Set or a class instance keeps its data where JSON.stringify
  // doesn't look, so it would be saved as {}. Only a plain object is saved
  if (!isPlainObject(draft)) {
    console.log(`Not saved: a ${draft.constructor.name} can't be saved as JSON`);
    return;
  }
  // A stand-in for writing the file
  console.log(`Saved ${JSON.stringify(draft)}`);
}

saveDraft({ title: "Trip", days: 3 });
saveDraft(new Map([["title", "Trip"]]));

// Example output:
// Saved {"title":"Trip","days":3}
// Not saved: a Map can't be saved as JSON
