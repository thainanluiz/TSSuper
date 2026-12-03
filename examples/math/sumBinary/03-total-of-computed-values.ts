// Measure the length of a path from the coordinates of its points
import { sumBinary } from "@thainanluiz/tssuper/math";

const points: [number, number][] = [
  [0, 0],
  [3, 4],
  [6, 8],
  [9, 12],
];

// The length of each segment is computed with Math.hypot
const segments = points.slice(1).map(([x, y], i) => {
  const [previousX, previousY] = points[i] ?? [0, 0];
  return Math.hypot(x - previousX, y - previousY);
});

console.log(sumBinary(segments)); // => 15
