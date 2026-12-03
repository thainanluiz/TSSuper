/**
 * The benchmark (tests/bench) without timing anything:
 * - each case runs once, against src, and its result is checked, so a renamed
 *   function or a changed parameter breaks npm test, not the next benchmark;
 * - the cases cover the functions and sizes the baseline keeps;
 * - the report compares two runs against the anchor, and flags only what
 *   changed beyond FLAG_ABOVE.
 * npm run bench measures the build (tests/bench/run.mjs).
 */
import { afterAll, describe, expect, test } from "vitest";
import { tssuper } from "../helpers/subject";
import { ANCHOR, LARGE, SIZES, defineCases, type Case } from "./cases.mjs";
import {
  FLAG_ABOVE,
  compare,
  formatChange,
  formatNs,
  formatRatio,
  markdownReport,
  textReport,
  type Result,
  type Run,
} from "./report.mjs";

const { cases, dispose } = defineCases(tssuper);
afterAll(() => dispose());

const STATISTICS = ["meanBinary", "meanDecimal", "medianBinary", "medianDecimal", "sumBinary", "sumDecimal"];
const OTHERS = ["debounce", "mapLimit", "randomInt", "retry", "round", "secureRandomInt", "throttle"];

describe("the cases of the benchmark", () => {
  test("should give each case a name of its own", () => {
    const names = cases.map((testCase) => testCase.name);
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
  });

  test("should measure the anchor, a native case of 1e6 values", () => {
    expect(cases.find((testCase) => testCase.name === ANCHOR)).toMatchObject({ fn: null, n: LARGE });
  });

  test("should read each case against a native case that exists", () => {
    const natives = new Set(cases.filter((testCase) => testCase.fn === null).map((testCase) => testCase.name));
    const wrong = cases.filter((testCase) => testCase.native !== null && !natives.has(testCase.native));
    expect(wrong.map((testCase) => testCase.name)).toEqual([]);
  });

  test("should measure every function of the baseline, the statistics at every size", () => {
    const measured = [...new Set(cases.map((testCase) => testCase.fn).filter((fn) => fn !== null))].sort();
    expect(measured).toEqual([...STATISTICS, ...OTHERS].sort());
    for (const fn of STATISTICS) {
      const sizes = cases.filter((testCase) => testCase.name.startsWith(`${fn}, prices,`)).map((testCase) => testCase.n);
      expect(sizes, fn).toEqual(SIZES);
    }
  });

  test("should repeat the calls of nanoseconds in each sample", () => {
    const short = cases.filter((testCase) => testCase.group === "per call" || (testCase.n !== null && testCase.n <= 100));
    expect(short.filter((testCase) => testCase.calls < 100).map((testCase) => testCase.name)).toEqual([]);
  });

  test.each(cases.map((testCase) => [testCase.name, testCase] as const))(
    "should run %s once, with a plausible result",
    async (_name, testCase: Case) => {
      expect(testCase.check(await testCase.call(0))).toBe(true);
      expect(testCase.check(Symbol("not a result"))).toBe(false);
    },
    30_000
  );
});

describe("the report", () => {
  const result = (name: string, p50Ns: number, anchorRatio: number): Result => ({
    name,
    group: "statistics",
    fn: null,
    n: null,
    calls: 1,
    native: null,
    p50Ns,
    meanNs: p50Ns,
    rmePercent: 1,
    samples: 10,
    perElementNs: null,
    anchorRatio,
  });
  const runOf = (cases: Result[], changes: Partial<Run> = {}): Run => ({
    schema: 1,
    package: "0.3.2",
    commit: "73a3f66aa",
    date: "2026-12-03T12:00:00.000Z",
    runtime: { name: "node", version: "24.11.0" },
    machine: { os: "linux 6.8", arch: "x64", cpu: "A CPU", cores: 4 },
    tinybench: "6.2.3",
    githubRun: null,
    anchor: "anchor",
    cases,
    ...changes,
  });

  test("should print times with a unit", () => {
    expect([0.85, 95, 1349, 13_489, 104_000_000, 1_200_000_000].map(formatNs)).toEqual([
      "0.85 ns",
      "95 ns",
      "1.35 µs",
      "13.5 µs",
      "104.0 ms",
      "1.20 s",
    ]);
    expect([0.123, -0.04, 0].map(formatChange)).toEqual(["+12%", "-4%", "0%"]);
    expect([0.94, 9.96, 69.5, 6230].map(formatRatio)).toEqual(["0.9x", "10.0x", "70x", "6230x"]);
  });

  test("should not flag a case when the whole machine is slower", () => {
    const before = runOf([result("anchor", 100, 1), result("sum", 1000, 10)]);
    const after = runOf([result("anchor", 200, 1), result("sum", 2000, 10)]);
    const { changes, notes } = compare(after, before);
    expect(changes.map(({ name, change, anchorChange, flag }) => [name, change, anchorChange, flag])).toEqual([
      ["anchor", 1, 0, null],
      ["sum", 1, 0, null],
    ]);
    expect(notes).toEqual([]);
  });

  test("should flag a case that changed beyond the limit against the anchor, either way", () => {
    const limit = 1 + FLAG_ABOVE;
    const before = runOf([result("anchor", 100, 1), result("slower", 100, 1), result("faster", 100, 1), result("same", 100, 1)]);
    const after = runOf([
      result("anchor", 100, 1),
      result("slower", 100 * limit * 1.01, limit * 1.01),
      result("faster", 100 / (limit * 1.01), 1 / (limit * 1.01)),
      result("same", 100 * limit * 0.99, limit * 0.99),
    ]);
    expect(compare(after, before).changes.map(({ name, flag }) => [name, flag])).toEqual([
      ["anchor", null],
      ["slower", "slower"],
      ["faster", "faster"],
      ["same", null],
    ]);
  });

  test("should list the new and the gone cases, and say when the runs differ", () => {
    const before = runOf([result("anchor", 100, 1), result("old", 100, 1)]);
    const after = runOf([result("anchor", 100, 1), result("new", 100, 1)], {
      runtime: { name: "bun", version: "1.4.4" },
      machine: { os: "linux 6.8", arch: "x64", cpu: "Another CPU", cores: 4 },
    });
    const { changes, notes } = compare(after, before);
    expect(changes.map(({ name, flag }) => [name, flag])).toEqual([
      ["anchor", null],
      ["new", "new"],
      ["old", "gone"],
    ]);
    expect(notes).toEqual([
      "Different runtimes (Node.js 24.11.0 before): the changes compare two engines.",
      "Different machines (A CPU, 4 cores, before): read the change against the anchor.",
    ]);
  });

  test("should print one row per case, and the gone ones, in both formats", () => {
    const before = runOf([result("anchor", 100, 1), result("gone", 100, 1)]);
    const after = runOf([result("anchor", 100, 1), { ...result("sum | n=2", 300, 3), native: "anchor", perElementNs: 150 }]);
    const comparison = compare(after, before);

    const text = textReport(after, comparison).split("\n");
    expect(text[0]).toBe("Node.js 24.11.0 · linux 6.8 x64 · A CPU (4 cores) · @thainanluiz/tssuper 0.3.2 (73a3f66) · tinybench 6.2.3 · 2026-12-03T12:00:00.000Z");
    expect(text.find((line) => line.startsWith("sum | n=2"))).toMatch(/^sum \| n=2 +300 ns +150 ns +±1\.0% +10 +3\.0x anchor +new$/);
    expect(text.find((line) => line.startsWith("gone"))).toMatch(/^gone +gone$/);

    const markdown = markdownReport(after, comparison).split("\n");
    const table = markdown.filter((line) => line.startsWith("|"));
    expect(markdown[0]).toBe("### Node.js 24.11.0");
    expect(table).toHaveLength(2 + 3);
    expect(table[3]).toBe("| sum \\| n=2 | 300 ns | 150 ns | ±1.0% | 10 | 3.0x anchor |  |  | new |");
    // Every row has as many cells as the header
    const cells = (line: string) => line.split(/(?<!\\)\|/).length;
    expect(new Set(table.map(cells)).size).toBe(1);
  });
});
