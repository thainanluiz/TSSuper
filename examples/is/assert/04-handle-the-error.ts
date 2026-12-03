// Tell a save file from an older version of a game from other errors
import { assert, isPlainObject } from "@thainanluiz/tssuper/is";

// A stand-in for a save file that an older version of the game wrote as a list
const file = "[3, 1200]";

function loadGame(text: string) {
  const save: unknown = JSON.parse(text);
  assert(isPlainObject(save), "The save file is from an older version");
  return save;
}

try {
  loadGame(file);
} catch (error) {
  // assert throws an Error named AssertionError: check the name, as with the
  // TimeoutError of async.timeout. Other errors, such as the SyntaxError of a
  // damaged file, go on
  if ((error as Error).name === "AssertionError") {
    console.log(`Can't load: ${(error as Error).message}`); // => Can't load: The save file is from an older version
  } else {
    throw error;
  }
}
