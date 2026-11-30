/**
 * Runs every example in examples/ (including subfolders) and checks that it
 * prints what its "Example output" comment says.
 *
 * Each example runs the way examples/README.md tells users to run it: passed
 * to Node.js on standard input as a TypeScript ES module, from the repository
 * root, so it imports the package by its name from `dist`. Build first
 * (`npm run build`). environment.mjs is loaded before the example: timers and
 * dates use a virtual clock, Math.random returns a fixed value and console
 * output is captured in order.
 *
 * Comparison rules:
 *
 * - The documented output is every comment line after `// Example output:`,
 *   up to the first line that starts with "(" (the notes) or the end of the
 *   comment block. Trailing spaces are ignored.
 * - Times are exact. A `~` before a number marks a value that varies in a
 *   real run, such as an elapsed time; under the virtual clock it does not
 *   vary, so the `~` is ignored (in the documented and in the printed line)
 *   and the number must match exactly.
 * - Random values are checked by range. Each example runs twice, with
 *   Math.random always 0 and always 1 - 2^-32, just below 1 (see
 *   environment.mjs for why not the largest number below 1). A number that
 *   differs between the two runs depends on Math.random: the documented value
 *   must lie between the two (an integer if both are integers). Everything
 *   else in the line must match exactly, and the number of lines and the
 *   text around those numbers must not depend on Math.random.
 *
 * An example also fails if it throws, exits with an error, rejects a promise
 * nobody handles or does not finish within 30 seconds.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const examplesDir = join(root, "examples");
const environment = pathToFileURL(join(here, "environment.mjs")).href;
const TIMEOUT_MS = 30_000;
const RANDOM_LABEL = { low: "0", high: "1 - 2^-32" };

// A number in the output: an optional minus sign, digits, an optional
// fraction and an optional exponent. The capture group keeps the numbers
// when a line is split, at the odd positions.
const NUMBER = /(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)/i;

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!process.features.typescript) {
  fail("examples: this check needs Node.js 22.18 or later (type stripping)");
}
if (!existsSync(join(root, "dist", "index.mjs"))) {
  fail("examples: dist/index.mjs not found, run `npm run build` first");
}

function findExamples() {
  return readdirSync(examplesDir, { recursive: true })
    .map((file) => String(file).replaceAll("\\", "/"))
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".d.ts"))
    .sort();
}

// The lines of the "Example output" comment, or null without one
function documentedOutput(source) {
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex((line) => /^\s*\/\/\s*Example output:\s*$/.test(line));
  if (start === -1) return null;
  const output = [];
  for (const line of lines.slice(start + 1)) {
    const comment = /^\s*\/\/ ?(.*)$/.exec(line);
    if (!comment || comment[1].startsWith("(")) break;
    output.push(comment[1].trimEnd());
  }
  return output;
}

// Runs the example and returns its output lines, or throws
function runExample(source, random) {
  const result = spawnSync(
    process.execPath,
    ["--disable-warning=ExperimentalWarning", "--import", environment, "--input-type=module-typescript"],
    {
      cwd: root,
      input: source,
      encoding: "utf8",
      timeout: TIMEOUT_MS,
      env: { ...process.env, EXAMPLE_RANDOM: random },
    }
  );
  if (result.error) {
    throw result.error.code === "ETIMEDOUT"
      ? new Error(`did not finish within ${TIMEOUT_MS / 1000} seconds`)
      : result.error;
  }
  if (result.status !== 0) {
    throw new Error(
      `exited with code ${result.status} (Math.random always ${RANDOM_LABEL[random]})\n` +
        `${result.stdout}${result.stderr}`.trim()
    );
  }
  const lines = result.stdout.split(/\r?\n/).map((line) => line.trimEnd());
  if (lines.at(-1) === "") lines.pop();
  return lines;
}

// A `~` before a number only tells the reader that the value varies in a
// real run, so it is ignored on both sides: some examples print it themselves
function withoutTilde(line) {
  return line.replace(/~(?=-?\d)/g, "");
}

// Why a documented line does not match the printed ones, or null if it does.
// low and high are the line printed with Math.random always 0 and always
// 1 - 2^-32.
function lineProblem(documented, low, high) {
  if (low === high) {
    return withoutTilde(documented) === withoutTilde(low) ? null : `printed ${JSON.stringify(low)}`;
  }

  const [want, lows, highs] = [documented, low, high].map((line) => withoutTilde(line).split(NUMBER));
  if (lows.length !== highs.length || lows.some((part, i) => i % 2 === 0 && part !== highs[i])) {
    return (
      `only numbers may depend on Math.random, but the line changes from ` +
      `${JSON.stringify(low)} to ${JSON.stringify(high)}`
    );
  }
  const shape = `printed ${JSON.stringify(low)} to ${JSON.stringify(high)}, depending on Math.random`;
  if (want.length !== lows.length) return shape;

  for (let i = 0; i < want.length; i++) {
    if (i % 2 === 0 || lows[i] === highs[i]) {
      if (want[i] !== lows[i]) return shape;
      continue;
    }
    const value = Number(want[i]);
    const [min, max] = [Number(lows[i]), Number(highs[i])].sort((a, b) => a - b);
    if (value < min || value > max) {
      return `${want[i]} is outside the values the example can print there (${min} to ${max})`;
    }
    if (Number.isInteger(min) && Number.isInteger(max) && !Number.isInteger(value)) {
      return `${want[i]} should be an integer (the example prints ${min} to ${max} there)`;
    }
  }
  return null;
}

// The problems found by comparing the documented output with the two runs
function compare(documented, low, high) {
  if (documented === null) return ["no `// Example output:` comment"];
  if (low.length !== high.length) {
    return [`the number of lines depends on Math.random (${low.length} or ${high.length})`];
  }
  if (documented.length !== low.length) {
    return [`documents ${documented.length} lines, but the example printed ${low.length}`];
  }
  return documented.flatMap((line, i) => {
    const problem = lineProblem(line, low[i], high[i]);
    return problem ? [`line ${i + 1}: documented ${JSON.stringify(line)}\n    ${problem}`] : [];
  });
}

// The output as an "Example output" block, ready to compare or paste
function asComment(lines) {
  return lines.map((line) => `    // ${line}`.trimEnd()).join("\n");
}

const examples = findExamples();
if (examples.length === 0) fail(`examples: no example found in ${examplesDir}`);

let failed = 0;
for (const example of examples) {
  const name = `examples/${example}`;
  const source = readFileSync(join(examplesDir, example), "utf8");
  let low;
  let high;
  let problems;
  try {
    low = runExample(source, "low");
    high = runExample(source, "high");
    problems = compare(documentedOutput(source), low, high);
  } catch (error) {
    problems = [error instanceof Error ? error.message : String(error)];
  }

  if (problems.length === 0) {
    console.log(`  ok  ${name}`);
    continue;
  }
  failed++;
  console.log(`  FAIL ${name}`);
  for (const problem of problems) console.log(`  ${problem}`);
  if (low && high) {
    console.log(`  Printed with Math.random always ${RANDOM_LABEL.low}:`);
    console.log(asComment(low));
    if (high.join("\n") !== low.join("\n")) {
      console.log(`  Printed with Math.random always ${RANDOM_LABEL.high}:`);
      console.log(asComment(high));
    }
  }
}

const passed = examples.length - failed;
console.log(failed === 0 ? `examples: ${passed} passed` : `examples: ${failed} failed, ${passed} passed`);
process.exitCode = failed === 0 ? 0 : 1;
