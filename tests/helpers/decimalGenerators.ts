/**
 * Seeded arrays for the tests of the decimal sum and mean (and of the
 * reference in exactDecimal.ts), 2,000 per generator, the same on every run:
 * from values typed by people to every scale of the doubles. Each one makes
 * the decimal and the binary results differ often, so a decimal function that
 * fell back to the binary values would fail.
 */
import { random } from "./generators";
import { MAX, MIN } from "./statistics";

const SEED = 20261202;
const COUNT = 2000;

type Random = ReturnType<typeof random>;

/** `count` decimal digits, the first one not 0. */
const digits = (r: Random, count: number) =>
  Array.from({ length: count }, (_, i) => (i === 0 ? r.int(1, 9) : r.int(0, 9))).join("");

const arraysOf = (seed: number, make: (r: Random) => number[]) => {
  const r = random(seed);
  return Array.from({ length: COUNT }, () => make(r));
};

export const DECIMAL_GENERATORS: ReadonlyArray<readonly [name: string, make: () => number[][]]> = [
  ["prices with 2 decimal places", () =>
    arraysOf(SEED, (r) =>
      Array.from({ length: r.int(2, 20) }, () => r.sign() * Number(`${r.int(0, 99_999)}.${String(r.int(0, 99)).padStart(2, "0")}`))
    )],
  ["grades with 1 decimal place", () =>
    arraysOf(SEED + 1, (r) => Array.from({ length: r.int(2, 40) }, () => Number(`${r.int(0, 9)}.${r.int(0, 9)}`)))],
  ["typed values with 1 to 17 digits", () =>
    arraysOf(SEED + 2, (r) =>
      Array.from({ length: r.int(2, 12) }, () => {
        const text = digits(r, r.int(1, 17));
        const point = r.int(-8, text.length + 6);
        const placed =
          point <= 0
            ? `0.${"0".repeat(-point)}${text}`
            : point >= text.length
              ? text + "0".repeat(point - text.length)
              : `${text.slice(0, point)}.${text.slice(point)}`;
        return r.sign() * Number(placed);
      })
    )],
  ["exponential notation, at every scale", () =>
    arraysOf(SEED + 3, (r) =>
      Array.from({ length: r.int(2, 8) }, () => r.sign() * Number(`${digits(r, r.int(1, 17)).replace(/^(\d)/, "$1.")}e${r.int(-323, 307)}`))
    )],
  ["powers of ten from 1e-323 to 1e308", () =>
    arraysOf(SEED + 4, (r) => Array.from({ length: r.int(2, 8) }, () => r.sign() * Number(`1e${r.int(-323, 308)}`)))],
  ["the extremes", () => {
    const pool = [MAX, -MAX, MIN, -MIN, Number.MAX_SAFE_INTEGER, 2 ** 53, 1e308, -1e308, 1e292, 2e292, 1e-308, 0.1, 1, -1, 0];
    return arraysOf(SEED + 5, (r) => Array.from({ length: r.int(2, 6) }, () => pool[r.int(0, pool.length - 1)] as number));
  }],
  ["cancellation (a, b and -(a + b) in decimal, and at times a small rest)", () =>
    arraysOf(SEED + 6, (r) => {
      const places = r.int(0, 6);
      const a = r.int(-1e9, 1e9);
      const b = r.int(-1e9, 1e9);
      const scaled = (n: number) => Number(`${n}e-${places}`);
      const rest = r.int(0, 2) === 0 ? [] : [r.sign() * Number(`${digits(r, r.int(1, 5))}e-${r.int(10, 30)}`)];
      return r.shuffle([scaled(a), scaled(b), scaled(-(a + b)), ...rest]);
    })],
  ["decimal ties (an even integer past 2^53, and decimals that add up to 1)", () =>
    arraysOf(SEED + 7, (r) => {
      const base = 2 ** 53 + 2 * r.int(0, 2 ** 20);
      const places = r.int(1, 4);
      const k = r.int(1, 10 ** places - 1);
      const scaled = (n: number) => Number(`${n}e-${places}`);
      return r.shuffle([base, scaled(k), scaled(10 ** places - k)]);
    })],
];
