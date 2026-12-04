/**
 * Runs every example in examples/ (including subfolders) and checks what it
 * prints against what it documents. Then checks the checker itself with the
 * fixtures in fixtures/.
 *
 * Each example runs the way examples/README.md tells users to run it: passed
 * to Node.js on standard input as a TypeScript ES module, from the repository
 * root, so it imports the package by its name from `dist`. Build first
 * (`npm run build`). environment.mjs is loaded before the example: timers and
 * dates use a virtual clock, Math.random returns a fixed value, fetch is
 * blocked and console output is captured in order, with the line that
 * printed it.
 *
 * An example documents its output in one of three ways, never two at once:
 *
 * - `// =>` comments. `// => text` at the end of a line documents what each
 *   console call on that line prints (the line where the call starts). The
 *   line must print in both runs, the same text each time, and every line
 *   that prints needs one. Runs of spaces and line breaks count as one
 *   space, spaces just inside [ ] and { } don't count, and ' and " are the
 *   same quote, so `// => [1, "a"]` matches what Node.js prints for
 *   console.log([1, "a"]).
 * - An `// Example output:` block, for a sequence. The documented output is
 *   every comment line after `// Example output:`, up to the first line that
 *   starts with "(" (the notes) or the end of the comment block, compared
 *   line by line with everything printed. Trailing spaces are ignored.
 * - Nothing: the example must print nothing, only run.
 *
 * Times are exact. A `~` before a number marks a value that varies in a real
 * run, such as an elapsed time; under the virtual clock it does not vary, so
 * the `~` is ignored (in the documented and in the printed line) and the
 * number must match exactly.
 *
 * Random values are checked by range. Each example runs twice, with
 * Math.random always 0 and always 1 - 2^-32, just below 1 (see
 * environment.mjs for why not the largest number below 1). A number that
 * differs between the two runs depends on Math.random: the documented value
 * must lie between the two (an integer if both are integers). Everything
 * else in the line must match exactly, and the number of lines and the text
 * around those numbers must not depend on Math.random.
 *
 * A `// =>` comment may end with a range, as in `// => 4 (1 to 6)`, for a
 * value the two runs can't bound, such as one from crypto.getRandomValues
 * (always zeros here). The line must have one number: in the comment and in
 * both runs, it must lie in the range (and be an integer if both runs print
 * integers). The rest of the line must match exactly.
 *
 * An example also fails if it calls fetch (examples run offline), throws,
 * exits with an error, rejects a promise nobody handles or does not finish
 * within 30 seconds.
 *
 * The code blocks of the documentation with a `// =>` comment (README.md,
 * FUNCTIONS.md, the pages of docs/ and the comments of src/, as docBlocks.mjs
 * finds them) run the same way and follow the same rules, with each problem at
 * file:line. The blocks without one are only compiled, by
 * tests/docBlocks.test.ts.
 *
 * The fixtures are small examples for the rules above. Each one in
 * fixtures/pass must pass. Each one in fixtures/fail must fail with exactly
 * the problems its `// Fails: text` comments list, one comment per problem:
 * the text is part of the problem.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import { docBlocks, lineInFile } from "./docBlocks.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const examplesDir = join(root, "examples");
const fixturesDir = join(here, "fixtures");
const environment = pathToFileURL(join(here, "environment.mjs")).href;
const TIMEOUT_MS = 30_000;
const RANDOM_LABEL = { low: "0", high: "1 - 2^-32" };

// A number in the output: an optional minus sign, digits, an optional
// fraction and an optional exponent. The capture group keeps the numbers
// when a line is split, at the odd positions.
const NUMBER = /(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)/i;
// A `// =>` comment, and a range at its end
const ARROW = /^\/\/\s*=>\s?(.*?)\s*$/;
const RANGE = /^(.*?)\s*\((-?\d+(?:\.\d+)?(?:e[+-]?\d+)?) to (-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\)$/i;
// A problem a fixture in fixtures/fail must have
const FAILS = /^\s*\/\/ Fails: (.*?)\s*$/;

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

function findScripts(dir) {
  return readdirSync(dir, { recursive: true })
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

// The `// =>` comments, by line: { written, text, range }. The parser finds
// the comments, so a `//` inside a string, such as in a URL, or `// =>`
// inside another comment is not one.
function arrowComments(source) {
  const file = ts.createSourceFile("example.ts", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const comments = new Map();
  const seen = new Set();
  const add = (ranges) => {
    for (const { pos, end, kind } of ranges ?? []) {
      if (kind !== ts.SyntaxKind.SingleLineCommentTrivia || seen.has(pos)) continue;
      seen.add(pos);
      const arrow = ARROW.exec(source.slice(pos, end));
      if (!arrow) continue;
      const range = RANGE.exec(arrow[1]);
      comments.set(file.getLineAndCharacterOfPosition(pos).line + 1, {
        written: arrow[1],
        text: range ? range[1] : arrow[1],
        range: range ? [Number(range[2]), Number(range[3])] : null,
      });
    }
  };
  const visit = (node) => {
    add(ts.getLeadingCommentRanges(source, node.getFullStart()));
    add(ts.getTrailingCommentRanges(source, node.getEnd()));
    for (const child of node.getChildren(file)) visit(child);
  };
  visit(file);
  return comments;
}

// Runs the example once: its output lines, what each line of the example
// printed, the lines that called fetch and, if it did not end well, why.
// Throws if it does not finish in time.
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
      // File descriptor 3 receives the reports of environment.mjs
      stdio: ["pipe", "pipe", "pipe", "pipe"],
    }
  );
  if (result.error) {
    throw result.error.code === "ETIMEDOUT"
      ? new Error(`did not finish within ${TIMEOUT_MS / 1000} seconds`)
      : result.error;
  }
  const reports = (result.output[3] ?? "")
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line));
  const lines = result.stdout.split(/\r?\n/).map((line) => line.trimEnd());
  if (lines.at(-1) === "") lines.pop();
  return {
    lines,
    writes: reports.filter((report) => "text" in report),
    fetches: reports.filter((report) => "fetch" in report).map((report) => report.fetch),
    failure:
      result.status === 0
        ? null
        : `exited with code ${result.status} (Math.random always ${RANDOM_LABEL[random]})\n` +
          `${result.stdout}${result.stderr}`.trim(),
  };
}

// How a problem names a line of an example (a doc block names its file and
// line instead)
const lineOfExample = (line) => `line ${line}`;

// Why a run went wrong, apart from its output
function runProblems(run, where) {
  const problems = [];
  if (run.fetches.length > 0) {
    const at = run.fetches[0] === null ? "" : `${where(run.fetches[0])} `;
    problems.push(`${at}calls fetch: examples run offline, so use a stand-in function instead`);
  }
  if (run.failure !== null) problems.push(run.failure);
  return problems;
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

// Why a line documented with a range does not match the printed ones, or
// null if it does
function rangeProblem(documented, [min, max], low, high) {
  if (min > max) return `the range must go from the smaller number to the larger one`;
  const [want, lows, highs] = [documented, low, high].map((line) => withoutTilde(line).split(NUMBER));
  if (want.length !== 3) return "a line with a range must have exactly one number";
  if ([lows, highs].some((parts) => parts.length !== 3 || parts[0] !== want[0] || parts[2] !== want[2])) {
    return low === high
      ? `printed ${JSON.stringify(low)}`
      : `printed ${JSON.stringify(low)} to ${JSON.stringify(high)}, depending on Math.random`;
  }
  const outside = (value) => Number(value) < min || Number(value) > max;
  if (outside(want[1])) return `${want[1]} is outside the range`;
  for (const value of [lows[1], highs[1]]) {
    if (outside(value)) return `printed ${value}, outside the range`;
  }
  const integers = Number.isInteger(Number(lows[1])) && Number.isInteger(Number(highs[1]));
  if (integers && !Number.isInteger(Number(want[1]))) {
    return `${want[1]} should be an integer (the example prints integers there)`;
  }
  return null;
}

// The problems found by comparing an `Example output` block with the runs
function compareBlock(documented, low, high) {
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

// What a printed text looks like in a `// =>` comment: one line, with runs of
// spaces as one, no spaces just inside [ ] and { }, and " for every quote
function normalize(text) {
  return text
    .replace(/\s+/g, " ")
    .replace(/([[{]) /g, "$1")
    .replace(/ ([\]}])/g, "$1")
    .replaceAll("'", '"')
    .trim();
}

const printed = (write) => JSON.stringify(write.text.replace(/\r?\n$/, ""));

// The problems found by comparing the `// =>` comments with the runs
function compareArrows(arrows, low, high, where) {
  const problems = [];

  // Every line that prints must be documented
  const undocumented = new Map();
  for (const write of [...low, ...high]) {
    if (!arrows.has(write.line) && !undocumented.has(write.line)) undocumented.set(write.line, write);
  }
  for (const [line, write] of [...undocumented].sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity))) {
    problems.push(
      line === null
        ? `printed ${printed(write)} outside the code of the example`
        : `${where(line)} prints ${printed(write)} without a // => comment`
    );
  }

  for (const [line, comment] of [...arrows].sort(([a], [b]) => a - b)) {
    const label = `${where(line)}: documented ${JSON.stringify(comment.written)}`;
    const at = (writes) => writes.filter((write) => write.line === line).map((write) => normalize(write.text));
    const [lows, highs] = [at(low), at(high)];
    if (lows.length === 0 && highs.length === 0) {
      problems.push(`${label}, but nothing printed there`);
      continue;
    }
    if (lows.length !== highs.length) {
      problems.push(`${label}, but it prints ${lows.length} or ${highs.length} times, depending on Math.random`);
      continue;
    }
    const documented = normalize(comment.text);
    for (let i = 0; i < lows.length; i++) {
      const problem = comment.range
        ? rangeProblem(documented, comment.range, lows[i], highs[i])
        : lineProblem(documented, lows[i], highs[i]);
      if (problem) {
        problems.push(`${label}: ${problem}`);
        break;
      }
    }
  }
  return problems;
}

// The problems of an example, and its runs when it ran to the end. where
// names a line of the source in a problem.
function checkExample(source, where = lineOfExample) {
  try {
    const low = runExample(source, "low");
    if (runProblems(low, where).length > 0) return { problems: runProblems(low, where) };
    const high = runExample(source, "high");
    if (runProblems(high, where).length > 0) return { problems: runProblems(high, where) };

    const block = documentedOutput(source);
    const arrows = arrowComments(source);
    if (block !== null && arrows.size > 0) {
      return { problems: ["has both // => comments and an // Example output: block: use one of them"], low, high, block, where };
    }
    const problems =
      block !== null
        ? compareBlock(block, low.lines, high.lines)
        : compareArrows(arrows, low.writes, high.writes, where);
    return { problems, low, high, block, where };
  } catch (error) {
    return { problems: [error instanceof Error ? error.message : String(error)] };
  }
}

// The output as an "Example output" block, ready to compare or paste
function asComment(lines) {
  return lines.map((line) => `    // ${line}`.trimEnd()).join("\n");
}

// The output with the line of the example that printed each text
function byLine(writes, where) {
  return writes
    .map((write) => `    ${write.line === null ? "?" : where(write.line)}: ${write.text.replace(/\r?\n$/, "")}`.trimEnd())
    .join("\n");
}

function showOutput({ low, high, block, where }) {
  if (!low || !high) return;
  const show = block ? (run) => asComment(run.lines) : (run) => byLine(run.writes, where);
  console.log(`  Printed with Math.random always ${RANDOM_LABEL.low}:`);
  console.log(show(low));
  if (show(high) !== show(low)) {
    console.log(`  Printed with Math.random always ${RANDOM_LABEL.high}:`);
    console.log(show(high));
  }
}

// What a fixture got wrong: a problem it should have and did not, or one it
// should not have. Whitespace doesn't count in the comparison.
function fixtureMistakes(fixture, source, problems) {
  const flat = (text) => text.replace(/\s+/g, " ").trim();
  const expected = source.split(/\r?\n/).flatMap((line) => FAILS.exec(line)?.slice(1, 2) ?? []);
  const shouldFail = fixture.startsWith("fail/");
  if (!shouldFail && !fixture.startsWith("pass/")) return ["a fixture goes in fixtures/pass or fixtures/fail"];
  if (shouldFail && expected.length === 0) return ["a fixture in fixtures/fail lists its problems in // Fails: comments"];
  if (!shouldFail && expected.length > 0) return ["a fixture in fixtures/pass has no // Fails: comments"];

  const left = problems.map(flat);
  const mistakes = [];
  for (const text of expected) {
    const index = left.findIndex((problem) => problem.includes(flat(text)));
    if (index === -1) mistakes.push(`should have the problem ${JSON.stringify(text)}`);
    else left.splice(index, 1);
  }
  return [...mistakes, ...left.map((problem) => `has the problem ${JSON.stringify(problem)}`)];
}

const examples = findScripts(examplesDir);
if (examples.length === 0) fail(`examples: no example found in ${examplesDir}`);

let failed = 0;
for (const example of examples) {
  const name = `examples/${example}`;
  const result = checkExample(readFileSync(join(examplesDir, example), "utf8"));
  if (result.problems.length === 0) {
    console.log(`  ok  ${name}`);
    continue;
  }
  failed++;
  console.log(`  FAIL ${name}`);
  for (const problem of result.problems) console.log(`  ${problem}`);
  showOutput(result);
}
const passed = examples.length - failed;
console.log(failed === 0 ? `examples: ${passed} passed` : `examples: ${failed} failed, ${passed} passed`);

// The code blocks of the documentation that document a result
const blocks = docBlocks(root).filter((block) => arrowComments(block.lines.join("\n")).size > 0);
if (blocks.length === 0) fail("doc blocks: no code block with a // => comment found");
let blocksFailed = 0;
for (const block of blocks) {
  const name = `${block.file}:${block.line}`;
  const result = checkExample(block.lines.join("\n"), (line) => `${block.file}:${lineInFile(block, line)}`);
  if (result.problems.length === 0) {
    console.log(`  ok  ${name}`);
    continue;
  }
  blocksFailed++;
  console.log(`  FAIL ${name}`);
  for (const problem of result.problems) console.log(`  ${problem}`);
  showOutput(result);
}
const blocksPassed = blocks.length - blocksFailed;
console.log(
  blocksFailed === 0 ? `doc blocks: ${blocksPassed} passed` : `doc blocks: ${blocksFailed} failed, ${blocksPassed} passed`
);

// A fixture with a problem it doesn't list must fail, or no fixture in
// fixtures/pass could ever fail. No fixture can show that, so it is checked here
if (
  fixtureMistakes("pass/check.ts", "", ["one"]).length === 0 ||
  fixtureMistakes("fail/check.ts", "// Fails: one", ["one", "two"]).length === 0
) {
  fail("checker fixtures: a problem a fixture doesn't list goes unnoticed");
}

const fixtures = findScripts(fixturesDir);
let fixturesFailed = 0;
for (const fixture of fixtures) {
  const source = readFileSync(join(fixturesDir, fixture), "utf8");
  const result = checkExample(source);
  const mistakes = fixtureMistakes(fixture, source, result.problems);
  if (mistakes.length === 0) {
    console.log(`  ok  fixtures/${fixture}`);
    continue;
  }
  fixturesFailed++;
  console.log(`  FAIL fixtures/${fixture}`);
  for (const mistake of mistakes) console.log(`  ${mistake}`);
  showOutput(result);
}
const fixturesPassed = fixtures.length - fixturesFailed;
console.log(
  fixturesFailed === 0
    ? `checker fixtures: ${fixturesPassed} passed`
    : `checker fixtures: ${fixturesFailed} failed, ${fixturesPassed} passed`
);

process.exitCode = failed === 0 && blocksFailed === 0 && fixturesFailed === 0 && fixtures.length > 0 ? 0 : 1;
