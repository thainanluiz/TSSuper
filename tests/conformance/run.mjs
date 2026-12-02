/**
 * Runs the conformance checks (checks.mjs) on Node.js, Bun and Deno, against
 * the package as it gets published: packed with `npm pack`, installed from the
 * tarball in a temporary project, and loaded by its name there, with import
 * (entry.mjs, the ESM build) and with require (entry.cjs, the CommonJS build).
 *
 * Usage: node tests/conformance/run.mjs [--all] [--runtime <node|bun|deno>]...
 * - With no option, each runtime that is installed runs, and one that isn't
 *   is skipped with a warning.
 * - --all, as in CI: every runtime must run, and a missing one fails.
 * - --runtime picks the runtimes (repeat it for more than one), and each one
 *   picked must run.
 *
 * Bun and Deno are looked up on the PATH, or at the path in CONFORMANCE_BUN or
 * CONFORMANCE_DENO. Each run must end within 30 seconds: the checks of an
 * abort use 60-second timers, so a timer left behind fails it. It tests `dist`
 * as it is, so build first (`npm run test:conformance` does). The package has
 * no dependencies, so the tarball is installed offline.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const TIMEOUT_MS = 30_000;
const ENTRIES = [
  ["entry.mjs", "import"],
  ["entry.cjs", "require"],
];

// How to run a file on each runtime. Deno gets one permission, to read the
// temporary project (its require reads the files it loads; import doesn't),
// and must not stop to ask for another: one asked for is a failure
const RUNTIMES = {
  node: { find: () => process.execPath, args: (file) => [file] },
  bun: { find: () => findCommand("bun", "CONFORMANCE_BUN"), args: (file) => [file] },
  deno: {
    find: () => findCommand("deno", "CONFORMANCE_DENO"),
    args: (file) => ["run", "--no-prompt", "--allow-read=.", file],
  },
};

function fail(message) {
  console.error(`conformance: ${message}`);
  process.exit(1);
}

function parseArgs(args) {
  const picked = [];
  let all = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--all") all = true;
    else if (args[i] === "--runtime" && args[i + 1] in RUNTIMES) picked.push(args[++i]);
    else fail(`unknown option ${args[i]} ${args[i + 1] ?? ""}`.trim() + `; use --all or --runtime <${Object.keys(RUNTIMES).join("|")}>`);
  }
  return { names: picked.length > 0 ? [...new Set(picked)] : Object.keys(RUNTIMES), required: all || picked.length > 0 };
}

// Under `npm run`, the parent npm passes its settings down as npm_* variables;
// they are dropped, so the nested commands only see the temporary project
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^npm_/i.test(name))),
  npm_config_audit: "false",
  npm_config_fund: "false",
  npm_config_update_notifier: "false",
  NO_COLOR: "1",
};

// The command of a runtime: the path in the variable, or the name if it runs
// from the PATH; null if neither
function findCommand(name, variable) {
  const command = process.env[variable] || name;
  if (process.env[variable] && !existsSync(command)) fail(`${variable} points to ${command}, which does not exist`);
  const probe = spawnSync(command, ["--version"], { encoding: "utf8", env });
  return probe.error || probe.status !== 0 ? null : command;
}

// npm runs through this same Node.js, without a shell, so paths with spaces
// are safe. `npm run` sets npm_execpath; otherwise npm-cli.js is looked up next
// to the Node.js executable
function findNpmCli() {
  const fromNpmRun = process.env.npm_execpath;
  if (fromNpmRun && basename(fromNpmRun) === "npm-cli.js") return fromNpmRun;
  const nodeDir = dirname(process.execPath);
  const found = [
    join(nodeDir, "node_modules", "npm", "bin", "npm-cli.js"),
    join(nodeDir, "..", "lib", "node_modules", "npm", "bin", "npm-cli.js"),
  ].find((candidate) => existsSync(candidate));
  if (!found) fail("npm not found: run this with `npm run test:conformance`");
  return found;
}

function npm(args, cwd) {
  const result = spawnSync(process.execPath, [findNpmCli(), ...args], { cwd, env, encoding: "utf8", timeout: 120_000 });
  if (result.error || result.status !== 0) {
    throw new Error(`npm ${args.join(" ")} failed\n${result.error?.message ?? ""}${result.stdout}${result.stderr}`.trim());
  }
  return result.stdout;
}

const indent = (text) => text.trim().split(/\r?\n/).map((line) => `    ${line}`).join("\n");

// Runs one entry file on one runtime: null if every check passed, or why not
function runEntry(command, args, cwd) {
  const started = Date.now();
  const result = spawnSync(command, args, { cwd, env, encoding: "utf8", timeout: TIMEOUT_MS });
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  const ms = Date.now() - started;
  if (result.error?.code === "ETIMEDOUT") {
    return { ms, output, problem: `did not end within ${TIMEOUT_MS / 1000} s: a check is stuck, or a timer was left behind` };
  }
  if (result.error) return { ms, output, problem: result.error.message };
  if (result.status !== 0) return { ms, output, problem: `exited with code ${result.status}` };
  return { ms, output, problem: null };
}

const { names, required } = parseArgs(process.argv.slice(2));
for (const file of ["dist/index.mjs", "dist/index.js"]) {
  if (!existsSync(join(root, file))) fail(`${file} not found: run \`npm run build\` first`);
}

const started = Date.now();
// The real path: on Windows the temporary folder may come as a short 8.3 name,
// which Deno doesn't match against the --allow-read of the real one
const work = realpathSync.native(mkdtempSync(join(tmpdir(), "tssuper-conformance-")));
let failed = 0;
try {
  const packed = JSON.parse(npm(["pack", "--json", "--pack-destination", work], root));
  // npm 10 and 11 print an array, npm 12 an object keyed by package name
  const info = Array.isArray(packed) ? packed[0] : Object.values(packed)[0];
  writeFileSync(
    join(work, "package.json"),
    JSON.stringify({ name: "tssuper-conformance", version: "0.0.0", private: true, type: "module" }, null, 2)
  );
  npm(["install", `./${info.filename}`, "--prefix", work, "--offline", "--ignore-scripts", "--no-package-lock"], work);
  for (const file of ["checks.mjs", ...ENTRIES.map(([entry]) => entry)]) copyFileSync(join(here, file), join(work, file));
  console.log(`conformance: ${info.id}, installed from the tarball in a temporary project`);

  for (const name of names) {
    const { find, args } = RUNTIMES[name];
    const command = find();
    if (command === null) {
      const hint = `not found on the PATH; install it, or set CONFORMANCE_${name.toUpperCase()} to its path`;
      if (required) {
        failed++;
        console.log(`  FAIL ${name}: ${hint}`);
      } else {
        console.log(`  skip ${name}: ${hint}`);
      }
      continue;
    }
    for (const [entry, label] of ENTRIES) {
      const { ms, output, problem } = runEntry(command, args(entry), work);
      // The last line of a run names the runtime, its version and the counts
      const summary = output.trim().split(/\r?\n/).at(-1) ?? "";
      if (problem === null) {
        console.log(`  ok   ${name}, ${label}: ${summary} (${ms} ms)`);
      } else {
        failed++;
        console.log(`  FAIL ${name}, ${label}: ${problem} (${ms} ms)`);
        console.log(indent(output || "(no output)"));
      }
    }
  }
} catch (error) {
  failed++;
  console.log(`  FAIL ${error instanceof Error ? error.message : String(error)}`);
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 3 });
}

console.log(`conformance: ${failed === 0 ? "passed" : `${failed} failed`} in ${Date.now() - started} ms`);
process.exitCode = failed === 0 ? 0 : 1;
