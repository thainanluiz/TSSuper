/**
 * The benchmark (tests/bench) without timing anything:
 * - each case runs once, against src, and its result is checked, so a renamed
 *   function or a changed parameter breaks npm test, not the next benchmark;
 * - the cases cover the functions and sizes the baseline keeps;
 * - the report compares two runs, and flags only the functions of the
 *   package that changed beyond FLAG_ABOVE, between comparable runs.
 * npm run bench measures the build (tests/bench/run.mjs).
 */
import { afterAll, describe, expect, test } from "vitest";
import { tssuper } from "../helpers/subject";
import { SIZES, defineCases, type Case } from "./cases.mjs";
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

  test("should read each function of the package against a native case that exists", () => {
    const natives = new Set(cases.filter((testCase) => testCase.fn === null).map((testCase) => testCase.name));
    const wrong = cases.filter(
      (testCase) => (testCase.fn !== null || testCase.native !== null) && !natives.has(testCase.native ?? "")
    );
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
  const result = (name: string, p50Ns: number, fn: string | null = name): Result => ({
    name,
    group: "statistics",
    fn,
    n: null,
    calls: 1,
    native: null,
    p50Ns,
    meanNs: p50Ns,
    rmePercent: 1,
    samples: 10,
    perElementNs: null,
  });
  const runOf = (cases: Result[], changes: Partial<Run> = {}): Run => ({
    schema: 2,
    package: "0.3.2",
    commit: "73a3f66aa",
    date: "2026-12-03T12:00:00.000Z",
    runtime: { name: "node", version: "24.22.3" },
    machine: { os: "linux 7.0", arch: "x64", cpu: "A CPU", cores: 4 },
    tinybench: "6.2.3",
    githubRun: null,
    cases,
    ...changes,
  });
  const flags = ({ changes }: { changes: { name: string; flag: string | null }[] }) =>
    changes.map(({ name, flag }) => [name, flag]);

  test("should print times, changes and ratios with a unit", () => {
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

  test("should flag a function of the package beyond the limit either way, on the same CPU and runtime", () => {
    const limit = 1 + FLAG_ABOVE;
    const before = runOf([result("slower", 100), result("faster", 100), result("within", 100), result("native", 100, null)]);
    const after = runOf([
      result("slower", 100 * limit * 1.01),
      result("faster", 100 / (limit * 1.01)),
      result("within", 100 * limit * 0.99),
      result("native", 100 * limit * 2, null),
    ]);
    const comparison = compare(after, before);
    expect(comparison.comparable).toBe(true);
    expect(comparison.notes).toEqual([]);
    expect(flags(comparison)).toEqual([
      ["slower", "slower"],
      ["faster", "faster"],
      ["within", null],
      ["native", null],
    ]);
    expect(comparison.changes[3]?.change).toBeCloseTo(2 * limit - 1);
  });

  test("should flag nothing between different CPUs or runtimes, and say why", () => {
    const before = runOf([result("sum", 100)]);
    const twice = [result("sum", 300)];
    const otherCpu = compare(runOf(twice, { machine: { os: "linux 7.0", arch: "x64", cpu: "Another CPU", cores: 4 } }), before);
    const otherVersion = compare(runOf(twice, { runtime: { name: "node", version: "26.12.1" } }), before);
    const otherRuntime = compare(runOf(twice, { runtime: { name: "bun", version: "1.4.4" } }), before);
    for (const comparison of [otherCpu, otherVersion, otherRuntime]) {
      expect(comparison.comparable).toBe(false);
      expect(flags(comparison)).toEqual([["sum", null]]);
      expect(comparison.changes[0]?.change).toBe(2);
    }
    const nothing = "Nothing is flagged: only runs on the same CPU model and runtime are comparable.";
    expect(otherCpu.notes).toEqual([
      "Different CPUs (A CPU, 4 cores, before): a CPU model alone changes some cases by more than twice.",
      nothing,
    ]);
    expect(otherVersion.notes).toEqual(["Different versions of the runtime (Node.js 24.22.3 before).", nothing]);
    expect(otherRuntime.notes).toEqual(["Different runtimes (Node.js 24.22.3 before): the changes compare two engines.", nothing]);
  });

  test("should list the new and the gone cases", () => {
    const comparison = compare(runOf([result("kept", 100), result("new", 100)]), runOf([result("kept", 100), result("old", 100)]));
    expect(flags(comparison)).toEqual([
      ["kept", null],
      ["new", "new"],
      ["old", "gone"],
    ]);
  });

  test("should read a baseline of schema 1, with its anchor, as one of schema 2", () => {
    const old = {
      ...runOf([{ ...result("sum", 100), anchorRatio: 0.5 } as Result]),
      schema: 1 as const,
      anchor: "for loop",
    };
    expect(flags(compare(runOf([result("sum", 200)]), old))).toEqual([["sum", "slower"]]);
  });

  test("should print one row per case, and the gone ones, in both formats", () => {
    const before = runOf([result("loop", 100, null), result("gone", 100)]);
    const after = runOf([result("loop", 100, null), { ...result("sum | n=2", 300), native: "loop", perElementNs: 150 }]);
    const comparison = compare(after, before);

    const text = textReport(after, comparison).split("\n");
    expect(text[0]).toBe(
      "Node.js 24.22.3 · linux 7.0 x64 · A CPU (4 cores) · @thainanluiz/tssuper 0.3.2 (73a3f66) · tinybench 6.2.3 · 2026-12-03T12:00:00.000Z"
    );
    expect(text.find((line) => line.startsWith("sum | n=2"))).toMatch(/^sum \| n=2 +300 ns +150 ns +±1\.0% +10 +3\.0x loop +new$/);
    expect(text.find((line) => line.startsWith("gone"))).toMatch(/^gone +gone$/);

    const markdown = markdownReport(after, comparison).split("\n");
    const table = markdown.filter((line) => line.startsWith("|"));
    expect(markdown[0]).toBe("### Node.js 24.22.3");
    expect(table).toHaveLength(2 + 3);
    expect(table[3]).toBe("| sum \\| n=2 | 300 ns | 150 ns | ±1.0% | 10 | 3.0x loop |  | new |");
    // Every row has as many cells as the header
    const cells = (line: string) => line.split(/(?<!\\)\|/).length;
    expect(new Set(table.map(cells)).size).toBe(1);
  });
});
