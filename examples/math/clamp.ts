// Keep a volume level between 0 and 100, whatever value a slider sends
import { clamp } from "@thainanluiz/tssuper/math";

function setVolume(level: number) {
  return clamp(level, { min: 0, max: 100 });
}

console.log(setVolume(130)); // => 100
console.log(setVolume(-5)); // => 0
console.log(setVolume(42)); // => 42
