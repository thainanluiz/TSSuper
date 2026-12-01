// Keep a tooltip of 200 pixels inside a window of 800, wherever the pointer is
import { clamp } from "@thainanluiz/tssuper/math";

const windowWidth = 800;
const tooltipWidth = 200;

// The tooltip starts at the pointer, but can't start before 0 or end after 800
function tooltipLeft(pointerX: number) {
  return clamp(pointerX, { min: 0, max: windowWidth - tooltipWidth });
}

console.log(tooltipLeft(350)); // => 350
console.log(tooltipLeft(750)); // => 600
