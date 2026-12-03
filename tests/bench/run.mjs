/**
 * The benchmark of the package: the cases of tests/bench/cases.mjs, measured
 * with tinybench on the build in dist/, in the runtime that runs this script.
 *
 *   npm run bench [-- options]           Node.js (builds first)
 *   bun tests/bench/run.mjs [options]    Bun, after npm run build
 *
 * Options:
 *   --filter <text>    only the cases whose name contains the text (the
 *                      anchor is always measured)
 *   --save <file>      write the results as JSON, as the baseline files of
 *                      tests/bench/baseline (node.json, bun.json)
 *   --compare <file>   show how each case changed against a saved JSON
 *   --summary <file>   append the report in Markdown (a job summary)
 *
 * To compare a change on one machine, save a run before it and compare a
 * run after it with that file. Against a file from another machine, read the
 * change against the anchor (a for loop adding 1e6 prices, measured every
 * run).
 *
 * The numbers never make it fail: it exits with an error only when a case
 * breaks. Run nothing else meanwhile: two benchmarks running together slow
 * each other down, up to twice on a desktop.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { arch, cpus, platform, release } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { Bench } from "tinybench";
import { ANCHOR, LARGE, defineCases } from "./cases.mjs";
import { compare, environmentLabel, formatNs, markdownReport, textReport } from "./report.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const isBun = typeof globalThis.Bun !== "undefined";

const { values: options } = parseArgs({
  options: {
    filter: { type: "string" },
    save: { type: "string" },
    compare: { type: "string" },
    summary: { type: "string" },
  },
});

const dist = join(root, "dist", "index.mjs");
if (!existsSync(dist)) {
  console.error("dist/index.mjs not found: run npm run build first (npm run bench does).");
  process.exit(1);
}
const library = await import(pathToFileURL(dist).href);
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

function commit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

const machineCpus = cpus();
const run = {
  schema: 1,
  package: readJson(join(root, "package.json")).version,
  commit: commit(),
  date: new Date().toISOString(),
  runtime: isBun ? { name: "bun", version: globalThis.Bun.version } : { name: "node", version: process.versions.node },
  machine: {
    os: `${platform()} ${release()}`,
    arch: arch(),
    cpu: machineCpus[0]?.model.trim() ?? "unknown",
    cores: machineCpus.length,
  },
  tinybench: readJson(join(root, "node_modules", "tinybench", "package.json")).version,
  githubRun: process.env.GITHUB_RUN_ID ?? null,
  anchor: ANCHOR,
  cases: [],
};

/**
 * The sampling of a case. A case of 1e6 values takes up to a third of a
 * second per call, so it takes 10 samples; the others take at least 64 and
 * half a second. Bun warms up longer: its JIT kept speeding the large cases
 * up for about a second.
 */
function samplingOf(testCase) {
  return testCase.n === LARGE
    ? { time: 500, iterations: 10, warmupTime: isBun ? 1000 : 250, warmupIterations: 3 }
    : { time: 500, iterations: 64, warmupTime: isBun ? 500 : 250, warmupIterations: 16 };
}

// The last result of each sample, kept so no call can be skipped as unused
let sink;

/** One sample: `calls` calls of the case. */
function sampleOf({ call, calls, async }) {
  if (async) {
    return async () => {
      let last;
      for (let i = 0; i < calls; i++) last = await call(i);
      sink = last;
    };
  }
  return () => {
    let last;
    for (let i = 0; i < calls; i++) last = call(i);
    sink = last;
  };
}

/** Free the memory of the previous case, where the runtime allows it. */
function collectGarbage() {
  if (isBun) globalThis.Bun.gc(true);
  else globalThis.gc?.();
}

const { cases, dispose } = defineCases(library);
const selected = cases.filter(
  (testCase) => testCase.name === ANCHOR || options.filter === undefined || testCase.name.includes(options.filter)
);

console.log(environmentLabel(run));
console.log(`${selected.length} cases\n`);

try {
  // Every case once, with its result checked, before anything is measured
  for (const testCase of selected) {
    const value = await testCase.call(0);
    if (!testCase.check(value)) throw new Error(`${testCase.name}: unexpected result ${String(value)}`);
  }

  const measured = [];
  for (const testCase of selected) {
    collectGarbage();
    const bench = new Bench({ name: testCase.name, throws: true, ...samplingOf(testCase) });
    bench.add(testCase.name, sampleOf(testCase));
    await bench.run();
    const result = bench.tasks[0]?.result;
    if (result?.state !== "completed") throw new Error(`${testCase.name}: ${result?.state ?? "not run"}`);

    // tinybench gives milliseconds per sample; a sample is `calls` calls
    const perCall = (ms) => (ms * 1e6) / testCase.calls;
    const entry = {
      name: testCase.name,
      group: testCase.group,
      fn: testCase.fn,
      n: testCase.n,
      calls: testCase.calls,
      native: testCase.native,
      p50Ns: perCall(result.latency.p50),
      meanNs: perCall(result.latency.mean),
      rmePercent: result.latency.rme,
      samples: result.latency.samplesCount,
      perElementNs: testCase.n === null ? null : perCall(result.latency.p50) / testCase.n,
    };
    measured.push(entry);
    console.log(
      `${testCase.name.padEnd(42)} ${formatNs(entry.p50Ns).padStart(9)}  ±${entry.rmePercent.toFixed(1)}%  (${entry.samples} samples)`
    );
  }

  // Each time against the anchor's, in this same run; rounded to 4
  // significant digits, which is more than the noise allows
  const anchor = measured.find((entry) => entry.name === ANCHOR);
  const round = (value) => (value === null ? null : Number(value.toPrecision(4)));
  run.cases = measured.map((entry) => ({
    ...entry,
    p50Ns: round(entry.p50Ns),
    meanNs: round(entry.meanNs),
    rmePercent: round(entry.rmePercent),
    perElementNs: round(entry.perElementNs),
    anchorRatio: round(entry.p50Ns / anchor.p50Ns),
  }));
} finally {
  dispose();
}

let comparison;
if (options.compare !== undefined) {
  if (existsSync(options.compare)) {
    comparison = compare(run, readJson(options.compare));
  } else {
    console.log(`\nNo results at ${options.compare}: nothing to compare with.`);
  }
}

console.log(`\n${textReport(run, comparison)}`);

if (options.save !== undefined) {
  const file = resolve(options.save);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(run, null, 2)}\n`);
  console.log(`\nSaved ${file}`);
}
if (options.summary !== undefined) appendFileSync(options.summary, `${markdownReport(run, comparison)}\n`);
if (sink === Symbol.for("never")) console.log("");
