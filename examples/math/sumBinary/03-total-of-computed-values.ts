// Measure the length of a path from the coordinates of its points
import { sumBinary } from "@thainanluiz/tssuper/math";

const points: [number, number][] = [
  [0, 0],
  [1, 1],
  [3, 2],
  [4, 4],
  [7, 5],
];

// The length of each segment is computed with Math.hypot
const segments = points.slice(1).map(([x, y], i) => {
  const [previousX, previousY] = points[i] ?? [0, 0];
  return Math.hypot(x - previousX, y - previousY);
});

console.log(sumBinary(segments)); // => 9.048627177541054
