/**
 * Smoke test of the package as it gets published.
 *
 * It packs the package the way `npm publish` does, checks what the tarball
 * contains, installs it in a temporary project and uses it from the outside:
 * with `require`, with `import` and through the TypeScript compiler
 * (`moduleResolution` node16 for CommonJS and ESM, and bundler).
 *
 * It tests `dist` as it is, so build first (`npm run build`). It needs no
 * network: the package has no dependencies, so the tarball is installed with
 * `--offline`. The temporary project is removed at the end.
 *
 * SMOKE_PACKAGE_DIR packs another directory instead of the repository root;
 * it exists to check that this test fails on a broken package.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const packageDir = process.env.SMOKE_PACKAGE_DIR
  ? resolve(process.env.SMOKE_PACKAGE_DIR)
  : root;
const manifest = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
const tsc = join(root, "node_modules", "typescript", "bin", "tsc");

// Files allowed in the tarball besides dist/: npm always adds package.json,
// README and LICENSE
const METADATA = new Set(["package.json", "README.md", "LICENSE", "CHANGELOG.md"]);

// Under `npm run`, the parent npm passes its settings down as npm_* variables
// (prefixes that point at the repository among them). They are dropped, so
// the nested npm commands only see the temporary project.
const env = {
  ...Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^npm_/i.test(name))
  ),
  npm_config_audit: "false",
  npm_config_fund: "false",
  npm_config_update_notifier: "false",
};

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, env, encoding: "utf8", timeout: 120_000 });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      `${basename(command)} ${args.join(" ")} exited with ${result.status}\n` +
        `${result.stdout}${result.stderr}`.trim()
    );
  }
  return result.stdout;
}

// npm runs through this same Node, without a shell, so paths with spaces are
// safe on every platform. `npm run` sets npm_execpath; otherwise npm-cli.js
// is looked up next to the Node executable.
function findNpmCli() {
  const fromNpmRun = process.env.npm_execpath;
  if (fromNpmRun && basename(fromNpmRun) === "npm-cli.js") return fromNpmRun;
  const nodeDir = dirname(process.execPath);
  const candidates = [
    join(nodeDir, "node_modules", "npm", "bin", "npm-cli.js"),
    join(nodeDir, "..", "lib", "node_modules", "npm", "bin", "npm-cli.js"),
  ];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error("npm not found: run this test with `npm run test:smoke`");
  return found;
}
const npmCli = findNpmCli();
const npm = (args, cwd) => run(process.execPath, [npmCli, ...args], cwd);
const node = (args, cwd) => run(process.execPath, args, cwd);

// Every file that package.json points to: main, module, types and exports
function entryFiles(pkg) {
  const files = new Set();
  const visit = (value) => {
    if (typeof value === "string") {
      if (value.startsWith("./") && !value.includes("*")) files.add(value.slice(2));
    } else if (value && typeof value === "object") {
      Object.values(value).forEach(visit);
    }
  };
  visit([pkg.main, pkg.module, pkg.types, pkg.exports]);
  return [...files];
}

// Checks shared by the require and the import consumers
const CHECKS = String.raw`"use strict";
const assert = require("node:assert/strict");

module.exports = async function check(tssuper) {
  assert.deepEqual(Object.keys(tssuper).sort(), ["delay", "math"]);
  assert.deepEqual(Object.keys(tssuper.math).sort(), ["formatNumber", "randomInt"]);
  assert.deepEqual(Object.keys(tssuper.delay).sort(), ["fixedDelay", "fixedRepeater"]);

  const { math, delay } = tssuper;
  assert.equal(math.randomInt({ min: 4, max: 4 }), 4);
  const roll = math.randomInt();
  assert.ok(Number.isInteger(roll) && roll >= 0 && roll <= 10, "randomInt() in 0..10");
  assert.equal(math.formatNumber({ number: 1.005, decimalPlaces: 2 }), 1.01);

  const elapsed = await delay.fixedDelay({ ms: 5, returnElapsed: true }).promise;
  assert.equal(typeof elapsed, "number");
  let calls = 0;
  const count = await delay.fixedRepeater({ callback: () => { calls++; }, ms: 1, times: 3 }).promise;
  assert.equal(count, 3);
  assert.equal(calls, 3);

  // The built code keeps the error classes and messages
  assert.throws(() => math.formatNumber(null), {
    name: "TypeError",
    message: "props must be an object",
  });
  assert.throws(() => math.randomInt({ min: 2.5 }), RangeError);
  assert.throws(() => delay.fixedDelay({ ms: -1 }), RangeError);
};
`;

const REQUIRE_CONSUMER = String.raw`"use strict";
const assert = require("node:assert/strict");
const check = require("./check.cjs");

const tssuper = require("@thainanluiz/tssuper");
assert.match(require.resolve("@thainanluiz/tssuper"), /[\\/]dist[\\/]index\.js$/);
assert.equal(require("@thainanluiz/tssuper/package.json").version, process.argv[2]);
assert.throws(() => require("@thainanluiz/tssuper/dist/index.js"), {
  code: "ERR_PACKAGE_PATH_NOT_EXPORTED",
});
check(tssuper).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
`;

const IMPORT_CONSUMER = String.raw`import assert from "node:assert/strict";
import check from "./check.cjs";
import * as tssuper from "@thainanluiz/tssuper";
import { delay, math } from "@thainanluiz/tssuper";

assert.match(import.meta.resolve("@thainanluiz/tssuper"), /\/dist\/index\.mjs$/);
assert.equal(math, tssuper.math);
assert.equal(delay, tssuper.delay);
await assert.rejects(import("@thainanluiz/tssuper/dist/index.mjs"), {
  code: "ERR_PACKAGE_PATH_NOT_EXPORTED",
});
await check(tssuper);
`;

// The same consumer is compiled as .cts (node16 CommonJS), .mts (node16 ESM)
// and .ts (bundler). A wrong type below is a compile error.
const TYPES_CONSUMER = String.raw`import { delay, math } from "@thainanluiz/tssuper";

export const roll: number = math.randomInt({ min: 1, max: 6 });
export const rounded: number = math.formatNumber({ number: 1.005, decimalPlaces: 2 });
export const range: math.RandomIntProps = { min: 1 };
export const elapsed: Promise<number> = delay.fixedDelay({ ms: 10, returnElapsed: true }).promise;
export const done: Promise<void> = delay.fixedDelay({ ms: 10 }).promise;
export const options: delay.FixedDelayProps = { ms: 10, breakAt: 5 };
export const count: Promise<number> = delay.fixedRepeater({
  callback: async () => {},
  ms: 10,
  times: 2,
}).promise;

// @ts-expect-error min must be a number
math.randomInt({ min: "1" });
// @ts-expect-error ms is required
delay.fixedDelay({});
`;

const TYPE_MODES = [
  { label: "node16 CommonJS", file: "consumer.cts", module: "node16", resolution: "node16", declaration: "index.d.ts" },
  { label: "node16 ESM", file: "consumer.mts", module: "node16", resolution: "node16", declaration: "index.d.mts" },
  { label: "bundler", file: "consumer.ts", module: "esnext", resolution: "bundler", declaration: "index.d.mts" },
];

const work = mkdtempSync(join(tmpdir(), "tssuper-smoke-"));
let current = "setup";

try {
  current = "pack";
  const packed = JSON.parse(npm(["pack", "--json", "--pack-destination", work], packageDir));
  // npm 10 and 11 print an array, npm 12 an object keyed by package name
  const info = Array.isArray(packed) ? packed[0] : Object.values(packed)[0];
  const files = info.files.map((file) => file.path);
  console.log(`smoke: packed ${info.id} (${files.length} files)`);

  current = "tarball contents";
  const unexpected = files.filter((file) => !file.startsWith("dist/") && !METADATA.has(file));
  if (unexpected.length > 0) throw new Error(`unexpected files: ${unexpected.join(", ")}`);
  const missing = entryFiles(manifest).filter((file) => !files.includes(file));
  if (missing.length > 0) throw new Error(`files referenced by package.json are missing: ${missing.join(", ")}`);
  console.log("  ok  the tarball holds only dist and metadata, and every entry point");

  current = "runtime dependencies";
  for (const field of ["dependencies", "peerDependencies", "optionalDependencies"]) {
    const names = Object.keys(manifest[field] ?? {});
    if (names.length > 0) throw new Error(`${field} must be empty, found: ${names.join(", ")}`);
  }
  console.log("  ok  no runtime dependencies");

  current = "install";
  writeFileSync(
    join(work, "package.json"),
    JSON.stringify({ name: "tssuper-smoke", version: "0.0.0", private: true }, null, 2)
  );
  npm(
    [
      "install",
      `./${info.filename}`,
      "--prefix",
      work,
      "--offline",
      "--ignore-scripts",
      "--no-package-lock",
    ],
    work
  );
  console.log("  ok  installed offline in a temporary project");

  current = "require";
  writeFileSync(join(work, "check.cjs"), CHECKS);
  writeFileSync(join(work, "require.cjs"), REQUIRE_CONSUMER);
  node(["require.cjs", manifest.version], work);
  console.log("  ok  require: CommonJS build, exports, calls and errors");

  current = "import";
  writeFileSync(join(work, "import.mjs"), IMPORT_CONSUMER);
  node(["import.mjs"], work);
  console.log("  ok  import: ESM build, exports, calls and errors");

  for (const mode of TYPE_MODES) {
    current = `types (${mode.label})`;
    const config = `tsconfig.${mode.file}.json`;
    writeFileSync(join(work, mode.file), TYPES_CONSUMER);
    writeFileSync(
      join(work, config),
      JSON.stringify({
        compilerOptions: {
          target: "es2020",
          lib: ["es2020"],
          module: mode.module,
          moduleResolution: mode.resolution,
          strict: true,
          noEmit: true,
          // Check the package's own declaration files too
          skipLibCheck: false,
          types: [],
        },
        files: [mode.file],
      })
    );
    const listed = node([tsc, "-p", config, "--listFiles"], work);
    const declarations = listed
      .split(/\r?\n/)
      .filter((line) => /tssuper[\\/]dist[\\/]index\.d\.m?ts$/.test(line))
      .map((line) => basename(line));
    if (declarations.length !== 1 || declarations[0] !== mode.declaration) {
      throw new Error(`expected dist/${mode.declaration}, the compiler used: ${declarations.join(", ") || "none"}`);
    }
    console.log(`  ok  types (${mode.label}): dist/${mode.declaration}`);
  }

  console.log("smoke: passed");
} catch (error) {
  console.error(`  FAIL ${current}`);
  console.error(error instanceof Error ? error.message : error);
  console.error("smoke: failed");
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 3 });
}
