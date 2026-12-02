// Add up the points of a game. sum is deprecated since 0.2.3: it adds the
// binary values of the numbers, which surprises with decimal values typed by
// people (see 06-values-typed-in-decimal.ts). Version 0.3.0 replaces it with
// sumDecimal and sumBinary.
import { sum } from "@thainanluiz/tssuper/math";

const points = [12, 7, 23];
console.log(sum(points)); // => 42
