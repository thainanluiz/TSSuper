/**
 * Smoke test of the package as it gets published.
 *
 * It packs the package the way `npm publish` does, checks what the tarball
 * contains, installs it in a temporary project and uses it from the outside,
 * through the root and through each module's subpath
 * (`@thainanluiz/tssuper/math`, `@thainanluiz/tssuper/delay`):
 * - with `require` and with `import`;
 * - through the TypeScript compiler, with `moduleResolution` node16 (CommonJS
 *   and ESM), bundler and node10;
 * - bundled with esbuild, to check that a bundle keeps only the functions it
 *   imports, and that it is no larger than FUNCTIONS.md says;
 * - bundled with Rollup, to check what FUNCTIONS.md says of it: from the root
 *   it keeps only the functions used, and a `sleep` call without options is
 *   no larger than stated.
 *
 * It tests `dist` as it is, so build first (`npm run build`). It needs no
 * network: the package has no dependencies, so the tarball is installed with
 * `--offline`. Every check runs even when an earlier one fails, and the
 * temporary project is removed at the end.
 *
 * SMOKE_PACKAGE_DIR packs another directory instead of the repository root;
 * it exists to check that this test fails on a broken package.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const packageDir = process.env.SMOKE_PACKAGE_DIR
  ? resolve(process.env.SMOKE_PACKAGE_DIR)
  : root;
const manifest = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
const tsc = join(root, "node_modules", "typescript", "bin", "tsc");

// Each module is published twice: as a namespace of the root and as a
// subpath, @thainanluiz/tssuper/<module>. A new module or function goes here.
const MODULES = {
  math: [
    "clamp",
    "formatNumber",
    "meanBinary",
    "meanDecimal",
    "medianBinary",
    "medianDecimal",
    "randomFloat",
    "randomInt",
    "round",
    "secureRandomInt",
    "sumBinary",
    "sumDecimal",
  ],
  delay: ["fixedDelay", "fixedRepeater", "sleep"],
  async: ["debounce", "mapLimit", "retry", "throttle", "timeout"],
  is: ["assert", "isArray", "isDefined", "isNonNullable", "isPlainObject"],
};

// The tree-shaking check finds each function in a bundle by its
// declaration, in a build that minifies everything but the names. Error
// messages cannot tell the functions apart: some share one (clamp and
// randomInt both say "min must be less than or equal to max").
const declaration = (name) => `function ${name}(`;

const DELAY = MODULES.delay;
// The functions that take an abort signal
const WITH_SIGNAL = [...MODULES.delay, ...MODULES.async];
// The functions that reject a promise with the reason of the signal:
// debounce and throttle return no promise
const LIMITERS = ["debounce", "throttle"];
const WITH_ABORT_REASON = WITH_SIGNAL.filter((name) => !LIMITERS.includes(name));
// The functions that take an ms: the delay module, timeout, debounce and throttle
const WITH_MS = [...MODULES.delay, "timeout", ...LIMITERS];

// Other code that a bundle must keep with the functions that use it, and
// only with them, each with the public functions that use it:
// - the internal helpers, by their declaration (isProps is left out: every
//   function uses it);
// - the top-level constants, by their text. A bundler drops an unused one
//   only when it is a plain literal (see src/math/utils/intRange.ts), so a
//   constant built some other way would stay in every bundle;
// - the source of randomness, by the name of what is called.
const SHARED_MARKERS = {
  [declaration("intRange")]: ["randomInt", "secureRandomInt"],
  "between -9007199254740991": ["randomInt", "secureRandomInt"],
  [declaration("randomIndex")]: ["randomInt"],
  [declaration("secureRandomIndex")]: ["secureRandomInt"],
  // Each function keeps only its own source of randomness
  "Math.random": ["randomFloat", "randomInt"],
  getRandomValues: ["secureRandomInt"],
  [declaration("exactAdd")]: ["meanBinary", "sumBinary"],
  [declaration("exactRound")]: ["meanBinary", "sumBinary"],
  [declaration("exactSum")]: ["sumBinary"],
  [declaration("exactMean")]: ["meanBinary"],
  [declaration("nextNumber")]: ["meanBinary"],
  [declaration("subtractProduct")]: ["meanBinary"],
  // The sorted copy and its two middle values, for both medians
  [declaration("middleValues")]: ["medianBinary", "medianDecimal"],
  // The decimal forms keep their own code, and none of the binary one
  [declaration("decimalSum")]: ["meanDecimal", "medianDecimal", "sumDecimal"],
  [declaration("roundQuotient")]: ["meanDecimal", "medianDecimal", "sumDecimal"],
  [declaration("checkValues")]: ["meanBinary", "meanDecimal", "medianBinary", "medianDecimal", "sumBinary", "sumDecimal"],
  [declaration("roundDecimal")]: ["formatNumber", "round"],
  [declaration("shiftDecimalPoint")]: ["formatNumber", "round"],
  [declaration("isValidDelay")]: WITH_MS,
  "ms must be a positive number": WITH_MS,
  [declaration("isAbortSignal")]: WITH_SIGNAL,
  [declaration("abortReason")]: WITH_ABORT_REASON,
  "signal must be an AbortSignal if defined": WITH_SIGNAL,
  [declaration("isRetryDelay")]: ["retry"],
  [declaration("startDelay")]: ["fixedDelay", "sleep"],
  "breakAt must be a positive number": ["fixedDelay"],
  [declaration("isPromiseLike")]: ["fixedRepeater"],
  "times must be a positive integer": ["fixedRepeater"],
  // debounce and throttle check their props with the same code, but share
  // no algorithm: each bundle keeps its own function only
  [declaration("checkLimitProps")]: LIMITERS,
  "maxWait must be a positive number": LIMITERS,
  "leading and trailing must not both be false": LIMITERS,
  // The guards share no code; only assert has messages
  "Assertion failed": ["assert"],
  "message must be a string or a function": ["assert"],
};

// Every marker, with the public functions whose code contains it
const MARKERS = [
  ...Object.values(MODULES)
    .flat()
    .map((name) => [declaration(name), [name]]),
  ...Object.entries(SHARED_MARKERS),
];

// What esbuild keeps from each import. Through a subpath, only the imported
// function. Through the root, esbuild keeps the whole module that is used
// (Rollup goes down to the function), but never the other module.
const BUNDLES = [
  ...Object.entries(MODULES).flatMap(([module, functions]) =>
    functions.map((name) => ({
      label: `/${module}, ${name} only`,
      code: `export { ${name} } from "@thainanluiz/tssuper/${module}";`,
      keeps: [name],
      mayKeep: [],
      root: false,
      module,
    }))
  ),
  ...Object.entries(MODULES).map(([module, [name, ...others]]) => ({
    label: `root, ${module}.${name} only`,
    code: `import { ${module} } from "@thainanluiz/tssuper";\nexport const used = ${module}.${name};`,
    keeps: [name],
    mayKeep: others,
    root: true,
    module,
  })),
];

// The sizes that FUNCTIONS.md:76 ("Which one to use") states, in KB of 1000
// bytes, written as there. Each is a ceiling: a bundle passes while its size
// still rounds to the number, so the text stays true; one that grows past it
// fails, and the text and this table change together. Sizes are minified, and
// gzipped with the default level of node:zlib.
const SIZE_CLAIMS = {
  // esbuild through the root, which keeps the whole module that is used
  root: {
    math: { minified: "8.9", gzipped: "3.3" },
    delay: { minified: "3.0", gzipped: "1.2" },
    async: { minified: "6.5", gzipped: "2.2" },
    is: { minified: "0.8" },
  },
  // esbuild, one function through its subpath: each of them
  subpath: { minified: "2.4", gzipped: "1.2" },
  // Rollup, a sleep call without options through the subpath, minified with
  // esbuild: Rollup drops the code of the options the call never gives
  rollupSleep: { minified: "0.26" },
};

// What Rollup gets: a sleep call without options, and delay.sleep through the
// root, of which Rollup keeps only sleep (esbuild keeps the whole module)
const ROLLUP_SLEEP = `import { sleep } from "@thainanluiz/tssuper/delay";\nexport const done = sleep(1000);`;
const ROLLUP_ROOT = {
  label: "root, delay.sleep only",
  code: `import { delay } from "@thainanluiz/tssuper";\nexport const used = delay.sleep;`,
  keeps: ["sleep"],
  mayKeep: [],
};

// The largest size in bytes that still rounds to a size in KB as written:
// "8.9" allows up to 8949 bytes, "0.26" up to 264
function ceilingOf(kb) {
  const decimals = kb.split(".")[1]?.length ?? 0;
  return Math.round((Number(kb) + 0.5 / 10 ** decimals) * 1000) - 1;
}

// Compares a bundle's sizes with what FUNCTIONS.md:76 states of it
function checkSizes(label, sizes, claim) {
  const problems = [];
  const parts = [];
  for (const kind of ["minified", "gzipped"]) {
    if (claim[kind] === undefined) continue;
    const ceiling = ceilingOf(claim[kind]);
    parts.push(`${sizes[kind]} bytes ${kind} (at most ${ceiling})`);
    if (sizes[kind] > ceiling) {
      problems.push(
        `${label} grew past the ${claim[kind]} KB ${kind} that FUNCTIONS.md:76 states: ` +
          `${sizes[kind]} bytes, where ${ceiling} is the most that rounds to ${claim[kind]} KB. ` +
          `Change FUNCTIONS.md:76 and SIZE_CLAIMS in tests/smoke/smoke.mjs together.`
      );
    }
  }
  if (problems.length > 0) throw new Error(problems.join("\n"));
  return parts.join(", ");
}

const sizesOf = (text) => ({ minified: Buffer.byteLength(text), gzipped: gzipSync(text).length });

// The problems of a bundle, found by the markers: code that a function it
// keeps needs and that is missing, and code of a function it should not keep
function markerProblems(output, { keeps, mayKeep }) {
  const problems = [];
  for (const [marker, users] of MARKERS) {
    const present = output.includes(marker);
    if (users.some((name) => keeps.includes(name))) {
      if (!present) problems.push(`${JSON.stringify(marker)} is missing (used by ${users.join(", ")})`);
    } else if (present && !users.some((name) => mayKeep.includes(name))) {
      problems.push(`${JSON.stringify(marker)} was kept, though it belongs to ${users.join(", ")}`);
    }
  }
  return problems;
}

const keptBy = (output) =>
  Object.values(MODULES)
    .flat()
    .filter((name) => output.includes(declaration(name)));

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

// esbuild comes with tsup, a devDependency. It is loaded from tsup's own
// dependencies, so the test does not rely on how npm hoists packages.
let esbuild;
function loadEsbuild() {
  esbuild ??= createRequire(join(root, "node_modules", "tsup", "package.json"))("esbuild");
  return esbuild;
}

// Rollup is a devDependency of the repository, there for this test only
let rollup;
function loadRollup() {
  rollup ??= createRequire(join(root, "package.json"))("rollup").rollup;
  return rollup;
}

// Every file that package.json points to: main, module, types, exports and
// typesVersions
function entryFiles(pkg) {
  const files = new Set();
  const visit = (value) => {
    if (typeof value === "string") {
      if (value.startsWith("./") && !value.includes("*")) files.add(value.slice(2));
    } else if (value && typeof value === "object") {
      Object.values(value).forEach(visit);
    }
  };
  visit([pkg.main, pkg.module, pkg.types, pkg.exports, pkg.typesVersions]);
  return [...files];
}

// Checks shared by the require and the import consumers. check() takes the
// root, or an object with the module of each subpath.
const CHECKS = String.raw`"use strict";
const assert = require("node:assert/strict");

const MODULES = ${JSON.stringify(MODULES)};

async function check(tssuper) {
  assert.deepEqual(Object.keys(tssuper).sort(), Object.keys(MODULES).sort());
  for (const [module, functions] of Object.entries(MODULES)) {
    assert.deepEqual(Object.keys(tssuper[module]).sort(), [...functions].sort(), module);
  }

  const { async, delay, is, math } = tssuper;
  assert.equal(math.clamp(15, { min: 0, max: 10 }), 10);
  assert.equal(math.clamp(-5, { min: 0 }), 0);
  assert.equal(math.clamp(5), 5);
  const unit = math.randomFloat();
  assert.ok(typeof unit === "number" && unit >= 0 && unit < 1, "randomFloat() in [0, 1)");
  assert.equal(math.randomFloat({ min: 5, max: 5 }), 5);
  assert.equal(math.randomInt({ min: 4, max: 4 }), 4);
  // secureRandomInt draws from the runtime's crypto.getRandomValues, here the
  // real one of Node.js. Taken out of the namespace it still works: it calls
  // getRandomValues on globalThis.crypto, not on itself
  const code = math.secureRandomInt({ min: 100000, max: 999999 });
  assert.ok(Number.isSafeInteger(code) && code >= 100000 && code <= 999999, "secureRandomInt in range");
  assert.equal(math.secureRandomInt({ min: 7, max: 7 }), 7);
  const { secureRandomInt } = math;
  const die = secureRandomInt({ min: 1, max: 6 });
  assert.ok(Number.isSafeInteger(die) && die >= 1 && die <= 6, "detached secureRandomInt in range");
  const wide = secureRandomInt({ min: 0, max: Number.MAX_SAFE_INTEGER });
  assert.ok(Number.isSafeInteger(wide) && wide >= 0, "secureRandomInt over 53 bits");
  const roll = math.randomInt();
  assert.ok(Number.isInteger(roll) && roll >= 0 && roll <= 10, "randomInt() in 0..10");
  assert.equal(math.formatNumber({ number: 1.005, decimalPlaces: 2 }), 1.01);
  assert.equal(math.round(1.005, { decimalPlaces: 2 }), 1.01);
  assert.equal(math.round(-2.5), -3);
  // The binary forms: the exact sum, mean and median of the binary values,
  // rounded once
  const unsorted = [10, 9, 1, 2];
  assert.equal(math.sumBinary([]), 0);
  assert.equal(math.sumBinary([0.1, 0.2]), 0.30000000000000004);
  assert.equal(math.sumBinary([1e308, 1e308, -1e308]), 1e308);
  assert.equal(math.meanBinary([0.1, 0.2, 0.3]), 0.2);
  assert.equal(math.meanBinary([Number.MAX_VALUE, Number.MAX_VALUE]), Number.MAX_VALUE);
  assert.equal(math.medianBinary(unsorted), 5.5);
  assert.equal(math.medianBinary([0.2, 0.1]), 0.15000000000000002);
  // The decimal forms: each number as it prints, added exactly, rounded once
  assert.equal(math.sumDecimal([0.1, 0.2]), 0.3);
  assert.equal(math.sumDecimal([19.99, 5.01, 0.1]), 25.1);
  assert.equal(math.sumDecimal([Number.MAX_VALUE, 1e292]), Number.MAX_VALUE);
  assert.equal(math.meanDecimal([0.1, 0.2]), 0.15);
  assert.equal(math.meanDecimal([0.1, 0.2, 0.4]), 0.23333333333333334);
  assert.equal(math.medianDecimal([0.2, 0.1]), 0.15);
  assert.equal(math.medianDecimal([0.3, 0.1, 0.2]), 0.2);
  assert.equal(math.medianDecimal([Number.MAX_VALUE, Number.MAX_VALUE]), Number.MAX_VALUE);
  assert.deepEqual(unsorted, [10, 9, 1, 2]);

  const elapsed = await delay.fixedDelay({ ms: 5, returnElapsed: true }).promise;
  assert.equal(typeof elapsed, "number");
  let calls = 0;
  const count = await delay.fixedRepeater({ callback: () => { calls++; }, ms: 1, times: 3 }).promise;
  assert.equal(count, 3);
  assert.equal(calls, 3);
  assert.equal(await delay.sleep(1), undefined);

  // An abort rejects with the signal's reason, during the wait or before it.
  // The aborted sleep leaves no timer behind, or this process would wait 10 s.
  const controller = new AbortController();
  const reason = new Error("stopped");
  const sleeping = delay.sleep(10000, { signal: controller.signal });
  controller.abort(reason);
  await assert.rejects(sleeping, (error) => error === reason);
  await assert.rejects(delay.fixedDelay({ ms: 10000, signal: controller.signal }).promise, (error) => error === reason);
  await assert.rejects(
    delay.fixedRepeater({ callback: () => {}, ms: 10000, times: 2, signal: controller.signal }).promise,
    (error) => error === reason
  );
  // A signal without reason, like a polyfill, rejects with an AbortError
  const polyfill = { aborted: true, addEventListener() {}, removeEventListener() {} };
  await assert.rejects(delay.sleep(1, { signal: polyfill }), {
    name: "AbortError",
    message: "This operation was aborted",
  });

  // retry: tries again after a failure, and rejects with the last error
  let tries = 0;
  const value = await async.retry(
    (attempt) => {
      tries++;
      if (attempt < 3) throw new Error("not yet");
      return "done";
    },
    { delay: 1 }
  );
  assert.equal(value, "done");
  assert.equal(tries, 3);
  const last = new Error("last");
  await assert.rejects(
    async.retry(() => Promise.reject(last), { attempts: 2 }),
    (error) => error === last
  );
  // An abort during a long wait rejects with the reason and clears the timer
  // (or this process would wait 10 s), and the signal of fn gets the reason
  const outer = new AbortController();
  const stopped = new Error("stopped");
  let fnSignal;
  const waiting = async.retry(
    (attempt, signal) => {
      fnSignal = signal;
      throw new Error("fails");
    },
    { delay: 10000, signal: outer.signal }
  );
  await new Promise((resolve) => setTimeout(resolve, 5));
  outer.abort(stopped);
  await assert.rejects(waiting, (error) => error === stopped);
  assert.equal(fnSignal.aborted, true);
  assert.equal(fnSignal.reason, stopped);

  // timeout: the task's value in time; after ms, a TimeoutError that also
  // aborts the task's signal; an outer abort passed on to the task. A task
  // that never settles must not keep this process alive either
  assert.equal(await async.timeout({ task: async () => "in time", ms: 1000 }), "in time");
  let taskSignal;
  const late = async.timeout({
    task: (signal) => {
      taskSignal = signal;
      return new Promise(() => {});
    },
    ms: 5,
  });
  await assert.rejects(late, (error) => {
    assert.equal(error.constructor, Error);
    assert.equal(error.name, "TimeoutError");
    assert.equal(error.message, "This operation timed out after 5 ms");
    assert.equal(taskSignal.reason, error);
    return true;
  });
  const outerOfTimeout = new AbortController();
  const cut = new Error("cut");
  let cutSignal;
  const cutShort = async.timeout({
    task: (signal) => {
      cutSignal = signal;
      return new Promise(() => {});
    },
    ms: 10000,
    signal: outerOfTimeout.signal,
  });
  outerOfTimeout.abort(cut);
  await assert.rejects(cutShort, (error) => error === cut);
  assert.equal(cutSignal.reason, cut);

  // mapLimit: at most N at once, the results in the order of the items, and
  // the first failure aborts the callbacks' signal with that error
  let running = 0;
  let most = 0;
  const doubled = await async.mapLimit({
    items: [30, 10, 20, 5, 15],
    callback: (ms, index) =>
      new Promise((resolve) => {
        running++;
        most = Math.max(most, running);
        setTimeout(() => {
          running--;
          resolve(index * 2);
        }, ms);
      }),
    concurrency: 2,
  });
  assert.deepEqual(doubled, [0, 2, 4, 6, 8]);
  assert.equal(most, 2);
  const broken = new Error("broken");
  let callbackSignal;
  await assert.rejects(
    async.mapLimit({
      items: [1, 2, 3],
      callback: (item, index, signal) => {
        callbackSignal = signal;
        return item === 2 ? Promise.reject(broken) : new Promise(() => {});
      },
      concurrency: 3,
    }),
    (error) => error === broken
  );
  assert.equal(callbackSignal.reason, broken);

  // debounce: a burst runs once, ms after the last call, with the this and
  // the arguments of that call; flush() runs the waiting call at once
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const debounced = [];
  const field = { name: "field" };
  const search = async.debounce({
    callback(...args) {
      debounced.push([this, ...args]);
    },
    ms: 20,
  });
  assert.equal(search.call(field, "a"), undefined);
  search.call(field, "ab", 2);
  assert.equal(search.pending(), true);
  assert.deepEqual(debounced, []);
  await wait(60);
  assert.deepEqual(debounced, [[field, "ab", 2]]);
  assert.equal(search.pending(), false);
  search.call(field, "flushed");
  search.flush();
  assert.deepEqual(debounced.at(-1), [field, "flushed"]);
  // throttle: the first call runs at once, the last one of the window at its end
  const throttled = [];
  const progress = async.throttle({ callback: (value) => throttled.push(value), ms: 20 });
  progress(1);
  progress(2);
  progress(3);
  assert.deepEqual(throttled, [1]);
  assert.equal(progress.pending(), true);
  await wait(60);
  assert.deepEqual(throttled, [1, 3]);
  assert.equal(progress.pending(), false);
  // cancel() and an abort drop the waiting call and clear the timer (or this
  // process would wait 10 s); an aborted signal gives a function that never runs
  const never = () => assert.fail("a dropped call ran");
  const cancelled = async.debounce({ callback: never, ms: 10000 });
  cancelled(1);
  cancelled.cancel();
  assert.equal(cancelled.pending(), false);
  const stopLimiters = new AbortController();
  const abortedDebounce = async.debounce({ callback: never, ms: 10000, signal: stopLimiters.signal });
  const abortedThrottle = async.throttle({ callback: never, ms: 10000, leading: false, signal: stopLimiters.signal });
  abortedDebounce(1);
  abortedThrottle(1);
  stopLimiters.abort();
  assert.equal(abortedDebounce.pending(), false);
  assert.equal(abortedThrottle.pending(), false);
  const inert = async.throttle({ callback: never, ms: 10000, signal: stopLimiters.signal });
  inert(1);
  inert.flush();
  assert.equal(inert.pending(), false);
  // An error of a run in the timer comes out of the timer as it is: an
  // uncaught exception, here caught by a listener of the process
  const boom = new Error("boom");
  const failing = async.debounce({
    callback: () => {
      throw boom;
    },
    ms: 1,
  });
  const uncaught = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("the error of the run in the timer never came")), 1000);
    process.once("uncaughtException", (error) => {
      clearTimeout(timer);
      resolve(error);
    });
  });
  failing();
  assert.equal(await uncaught, boom);

  // is: the guards answer true or false for any value, a revoked proxy
  // included, and assert throws an Error named AssertionError
  assert.equal(is.isDefined(null), true);
  assert.equal(is.isDefined(undefined), false);
  assert.equal(is.isNonNullable(0), true);
  assert.equal(is.isNonNullable(null), false);
  assert.equal(is.isArray([]), true);
  assert.equal(is.isArray({ length: 0 }), false);
  assert.equal(is.isPlainObject({ a: 1 }), true);
  assert.equal(is.isPlainObject(Object.create(null)), true);
  assert.equal(is.isPlainObject(new Date()), false);
  const revocable = Proxy.revocable([], {});
  revocable.revoke();
  assert.equal(is.isArray(revocable.proxy), false);
  assert.equal(is.isPlainObject(revocable.proxy), false);
  assert.deepEqual([1, undefined, null].filter(is.isDefined), [1, null]);
  assert.deepEqual([1, undefined, null].filter(is.isNonNullable), [1]);
  assert.equal(is.assert(1), undefined);
  assert.throws(() => is.assert(0), (error) => {
    assert.equal(error.constructor, Error);
    assert.equal(error.name, "AssertionError");
    assert.equal(error.message, "Assertion failed");
    assert.equal(String(error), "AssertionError: Assertion failed");
    return true;
  });
  let built = 0;
  const lazy = () => {
    built++;
    return "built when it fails";
  };
  is.assert(true, lazy);
  assert.throws(() => is.assert("", lazy), { name: "AssertionError", message: "built when it fails" });
  assert.equal(built, 1);

  // The built code keeps the error classes and messages
  assert.throws(() => math.formatNumber(null), {
    name: "TypeError",
    message: "props must be an object",
  });
  assert.throws(() => math.randomInt({ min: 2.5 }), RangeError);
  assert.throws(() => async.timeout({ task: Promise.resolve(1), ms: 100 }), {
    name: "TypeError",
    message: "task must be a function",
  });
  assert.throws(() => async.mapLimit({ items: new Set([1]), callback: () => 1, concurrency: 1 }), {
    name: "TypeError",
    message: "items must be an array",
  });
  assert.throws(() => async.retry("not a function"), {
    name: "TypeError",
    message: "fn must be a function",
  });
  assert.throws(() => async.debounce({ callback: () => {}, ms: 100, maxWait: 50 }), {
    name: "RangeError",
    message: "maxWait must be greater than or equal to ms",
  });
  assert.throws(() => async.throttle({ callback: () => {}, ms: 100, leading: false, trailing: false }), {
    name: "RangeError",
    message: "leading and trailing must not both be false",
  });
  assert.throws(() => async.throttle({ callback: () => {}, ms: 0 }), {
    name: "RangeError",
    message: "ms must be a positive number (at most 2147483647)",
  });
  assert.throws(() => math.secureRandomInt({ min: 2.5 }), {
    name: "RangeError",
    message: "min must be a safe integer (between -9007199254740991 and 9007199254740991)",
  });
  assert.throws(() => math.clamp(1, { min: 2, max: 1 }), {
    name: "RangeError",
    message: "min must be less than or equal to max",
  });
  assert.throws(() => math.randomFloat({ min: 2 }), {
    name: "RangeError",
    message: "min must be less than or equal to max (max defaults to 1)",
  });
  assert.throws(() => math.sumBinary([1, , 3]), {
    name: "TypeError",
    message: "values[1] must be a finite number",
  });
  assert.throws(() => math.sumBinary(new Set([1])), {
    name: "TypeError",
    message: "values must be an array",
  });
  assert.throws(() => math.meanBinary([]), {
    name: "RangeError",
    message: "values must be a non-empty array",
  });
  assert.throws(() => math.medianBinary([1, NaN]), {
    name: "RangeError",
    message: "values[1] must be a finite number",
  });
  assert.throws(() => math.sumDecimal(new Set([1])), {
    name: "TypeError",
    message: "values must be an array",
  });
  assert.throws(() => math.meanDecimal([]), {
    name: "RangeError",
    message: "values must be a non-empty array",
  });
  assert.throws(() => math.medianDecimal(["0.1"]), {
    name: "TypeError",
    message: "values[0] must be a finite number",
  });
  assert.throws(() => math.round(1.5, { decimalPlaces: 101 }), {
    name: "RangeError",
    message: "decimalPlaces must be an integer (between 0 and 100)",
  });
  assert.throws(() => delay.fixedDelay({ ms: -1 }), RangeError);
  assert.throws(() => delay.sleep(0), RangeError);
  assert.throws(() => delay.sleep(1, { signal: controller }), {
    name: "TypeError",
    message: "signal must be an AbortSignal if defined",
  });
  assert.throws(() => is.assert(true, 404), {
    name: "TypeError",
    message: "message must be a string or a function if defined",
  });
}

module.exports = { MODULES, check };
`;

const REQUIRE_ROOT = String.raw`"use strict";
const assert = require("node:assert/strict");
const { MODULES, check } = require("./check.cjs");

const tssuper = require("@thainanluiz/tssuper");
assert.match(require.resolve("@thainanluiz/tssuper"), /[\\/]dist[\\/]index\.js$/);
assert.equal(require("@thainanluiz/tssuper/package.json").version, process.argv[2]);
assert.throws(() => require("@thainanluiz/tssuper/dist/index.js"), {
  code: "ERR_PACKAGE_PATH_NOT_EXPORTED",
});
// In CommonJS the namespaces stay plain objects, as in 0.1.0
for (const module of Object.keys(MODULES)) {
  assert.equal(Object.getPrototypeOf(tssuper[module]), Object.prototype, module + " is not a plain object");
}
check(tssuper).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
`;

const REQUIRE_SUBPATHS = String.raw`"use strict";
const assert = require("node:assert/strict");
const { MODULES, check } = require("./check.cjs");

const tssuper = require("@thainanluiz/tssuper");
const subpaths = {};
for (const module of Object.keys(MODULES)) {
  const specifier = "@thainanluiz/tssuper/" + module;
  subpaths[module] = require(specifier);
  const resolved = require.resolve(specifier);
  assert.ok(
    resolved.replaceAll("\\", "/").endsWith("/dist/" + module + "/index.js"),
    specifier + " should resolve to dist/" + module + "/index.js, got " + resolved
  );
  assert.throws(() => require("@thainanluiz/tssuper/dist/" + module + "/index.js"), {
    code: "ERR_PACKAGE_PATH_NOT_EXPORTED",
  });
  // One copy of each function: the root and the subpath share it
  for (const name of MODULES[module]) {
    assert.equal(subpaths[module][name], tssuper[module][name], module + "." + name + " is not the same function in the root and in " + specifier);
  }
}
check(subpaths).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
`;

const IMPORT_ROOT = String.raw`import assert from "node:assert/strict";
import shared from "./check.cjs";
import * as tssuper from "@thainanluiz/tssuper";
import { async, delay, is, math } from "@thainanluiz/tssuper";

assert.match(import.meta.resolve("@thainanluiz/tssuper"), /\/dist\/index\.mjs$/);
assert.equal(async, tssuper.async);
assert.equal(is, tssuper.is);
assert.equal(math, tssuper.math);
assert.equal(delay, tssuper.delay);
await assert.rejects(import("@thainanluiz/tssuper/dist/index.mjs"), {
  code: "ERR_PACKAGE_PATH_NOT_EXPORTED",
});
await shared.check(tssuper);
`;

// Static named imports, as users write them: a missing export fails to link.
// Each one is renamed with its module in front (math_clamp), since is.assert
// would clash with the assert of node:assert
const IMPORT_SUBPATHS = [
  `import assert from "node:assert/strict";`,
  `import shared from "./check.cjs";`,
  `import * as tssuper from "@thainanluiz/tssuper";`,
  ...Object.entries(MODULES).flatMap(([module, functions]) => [
    `import * as ${module}Subpath from "@thainanluiz/tssuper/${module}";`,
    `import { ${functions.map((name) => `${name} as ${module}_${name}`).join(", ")} } from "@thainanluiz/tssuper/${module}";`,
  ]),
  "",
  `const subpaths = { ${Object.keys(MODULES).map((module) => `${module}: ${module}Subpath`).join(", ")} };`,
  `const named = { ${Object.entries(MODULES)
    .map(([module, functions]) => `${module}: { ${functions.map((name) => `${name}: ${module}_${name}`).join(", ")} }`)
    .join(", ")} };`,
  String.raw`const { MODULES, check } = shared;

for (const module of Object.keys(MODULES)) {
  const specifier = "@thainanluiz/tssuper/" + module;
  const resolved = import.meta.resolve(specifier);
  assert.ok(
    resolved.endsWith("/dist/" + module + "/index.mjs"),
    specifier + " should resolve to dist/" + module + "/index.mjs, got " + resolved
  );
  await assert.rejects(import("@thainanluiz/tssuper/dist/" + module + "/index.mjs"), {
    code: "ERR_PACKAGE_PATH_NOT_EXPORTED",
  });
  for (const name of MODULES[module]) {
    assert.equal(named[module][name], subpaths[module][name], name);
    // One copy of each function: the root and the subpath share it
    assert.equal(subpaths[module][name], tssuper[module][name], module + "." + name + " is not the same function in the root and in " + specifier);
  }
}
await check(subpaths);
`,
].join("\n");

// The same consumer is compiled in every mode of TYPE_MODES. A wrong type
// below is a compile error.
const TYPES_CONSUMER = String.raw`import { async, delay, is, math } from "@thainanluiz/tssuper";
import { assert, isArray, isDefined, isNonNullable, isPlainObject } from "@thainanluiz/tssuper/is";
import {
  debounce,
  retry,
  throttle,
  timeout,
  mapLimit,
  type AbortSignalLike as AsyncSignalLike,
  type DebouncedFunction,
  type DebounceProps,
  type MapLimitProps,
  type RetryContext,
  type RetryOptions,
  type TaskSignal,
  type ThrottledFunction,
  type ThrottleProps,
  type TimeoutProps,
} from "@thainanluiz/tssuper/async";
import {
  clamp,
  formatNumber,
  meanBinary,
  meanDecimal,
  medianBinary,
  medianDecimal,
  randomFloat,
  randomInt,
  round,
  secureRandomInt,
  sumBinary,
  sumDecimal,
  type ClampOptions,
  type FormatNumberProps,
  type RandomFloatProps,
  type RandomIntProps,
  type RoundOptions,
  type SecureRandomIntProps,
} from "@thainanluiz/tssuper/math";
import {
  fixedDelay,
  fixedRepeater,
  sleep,
  type AbortSignalLike,
  type FixedDelayProps,
  type FixedRepeaterProps,
  type SleepOptions,
} from "@thainanluiz/tssuper/delay";

// is, through the root and the subpath: the guards and assert narrow with the
// published declarations
declare const input: unknown;
declare const maybeName: string | undefined;
declare const words: string | readonly string[];
export function readConfig(raw: unknown): Record<PropertyKey, unknown> {
  assert(isPlainObject(raw), () => "config must be an object");
  return raw;
}
export function rootAssert(value: string | undefined): string {
  is.assert(value, "value is required");
  return value;
}
export function nameOrEmpty(): string {
  return is.isDefined(maybeName) ? maybeName : "";
}
export const definedItems: number[] = [1, undefined].filter(isDefined);
export const presentItems: number[] = [1, null, undefined].filter(isNonNullable);
export const rootPresentItems: number[] = [1, null].filter(is.isNonNullable);
export const list: readonly string[] = isArray(words) ? words : [words];
export const unknownList: unknown[] = is.isArray(input) ? input : [];
export const sameIs: [typeof is.assert, typeof is.isPlainObject] = [assert, isPlainObject];
export function destructured(value: string | undefined) {
  const { assert: loose } = is;
  // @ts-expect-error an assertion function needs a name with an explicit type
  loose(value);
}
// @ts-expect-error the message is text, or a function that gives it
assert(input, 404);

// retry, through the root and the subpath. This consumer has neither the DOM
// nor the Node.js typings, so the signal given to fn is the AbortSignalLike
export const retried: Promise<number> = async.retry((attempt) => attempt);
export const retryOptions: async.RetryOptions = {
  attempts: 3,
  delay: ({ attempt }: async.RetryContext) => attempt * 100,
  shouldRetry: (_error, attempt) => attempt < 3,
};
export const subpathRetried: Promise<string> = retry(async () => "done", retryOptions);
export const subpathRetryOptions: RetryOptions = retryOptions;
export const subpathContext: RetryContext = { attempt: 1, error: undefined };
export const sameRetry: typeof async.retry = retry;
export const aborted: Promise<boolean> = retry((_attempt, signal: TaskSignal) => signal.aborted);
export const likeSignal: Promise<AsyncSignalLike> = retry((_attempt, signal) => signal);
// @ts-expect-error fn must be a function
async.retry(Promise.resolve(1));
// timeout, through the root and the subpath; the task's signal is the
// AbortSignalLike here too
export const limited: Promise<number> = async.timeout({ task: () => 1, ms: 100 });
// TimeoutProps takes what the task returns, a promise included
export const timeoutProps: async.TimeoutProps<Promise<string>> = { task: async () => "x", ms: 100 };
export const subpathLimited: Promise<string> = timeout(timeoutProps);
export const subpathTimeoutProps: TimeoutProps<boolean> = { task: (signal) => signal.aborted, ms: 100 };
export const sameTimeout: typeof async.timeout = timeout;
export const taskSignal: Promise<AsyncSignalLike> = timeout({ task: (signal) => signal, ms: 100 });
// @ts-expect-error task must be a function, not a promise
async.timeout({ task: Promise.resolve(1), ms: 100 });
// mapLimit, through the root and the subpath; the callback's signal is the
// AbortSignalLike here too
export const mappedLengths: Promise<number[]> = async.mapLimit({
  items: ["a", "bb"],
  callback: (word) => word.length,
  concurrency: 2,
});
export const mapProps: async.MapLimitProps<number, Promise<string>> = {
  items: [1, 2],
  callback: async (item) => String(item),
  concurrency: 1,
};
export const subpathMapped: Promise<string[]> = mapLimit(mapProps);
export const subpathMapProps: MapLimitProps<string, boolean> = {
  items: ["a"],
  callback: (_item, _index, signal) => signal.aborted,
  concurrency: 1,
};
export const sameMapLimit: typeof async.mapLimit = mapLimit;
export const callbackSignals: Promise<AsyncSignalLike[]> = mapLimit({
  items: [1],
  callback: (_item, _index, signal) => signal,
  concurrency: 1,
});
// @ts-expect-error only arrays: spread a Set first
async.mapLimit({ items: new Set([1]), callback: (item: number) => item, concurrency: 1 });
// debounce and throttle, through the root and the subpath: the returned
// function takes the arguments of the callback
export const searchLater: async.DebouncedFunction<[query: string]> = async.debounce({
  callback: (query: string) => query.length,
  ms: 300,
});
searchLater("tssuper");
// @ts-expect-error the callback takes a string
searchLater(1);
export const debounceProps: DebounceProps<[number]> = { callback: (value) => value, ms: 100, maxWait: 500 };
export const subpathDebounced: DebouncedFunction<[number]> = debounce(debounceProps);
export const sameDebounce: typeof async.debounce = debounce;
export const throttleProps: async.ThrottleProps<[x: number, y: number]> = {
  callback: (x, y) => x + y,
  ms: 100,
  leading: undefined,
  trailing: false,
};
export const subpathThrottled: ThrottledFunction<[number, number]> = throttle(throttleProps);
export const sameThrottle: typeof async.throttle = throttle;
export const waitingCall: boolean = subpathThrottled.pending();
subpathThrottled.flush();
subpathThrottled.cancel();
// @ts-expect-error throttle has no maxWait
throttle({ callback: () => {}, ms: 100, maxWait: 200 });
// @ts-expect-error ms is required
debounce({ callback: () => {} });
// The two returned types have the same shape
export const sameShape: ThrottledFunction<[string]> = searchLater;
export const sameShapeBack: DebouncedFunction<[string]> = throttle({ callback: (_text: string) => {}, ms: 1 });
export const limiterProps: ThrottleProps<[]> = { callback: () => {}, ms: 1, signal: undefined };
export const clamped: number = math.clamp(15, { min: 0, max: 10 });
export const bounds: math.ClampOptions = { min: 0 };
export const unit: number = math.randomFloat();
export const floatRange: math.RandomFloatProps = { min: 1, max: 2 };
export const roll: number = math.randomInt({ min: 1, max: 6 });
export const rounded: number = math.formatNumber({ number: 1.005, decimalPlaces: 2 });
export const formatProps: math.FormatNumberProps = { number: 1.005, decimalPlaces: 2 };
export const roundedValue: number = math.round(1.005, { decimalPlaces: 2 });
export const places: math.RoundOptions = { decimalPlaces: 2 };
export const range: math.RandomIntProps = { min: 1 };
export const code: number = math.secureRandomInt({ min: 100000, max: 999999 });
export const secureRange: math.SecureRandomIntProps = { min: 1, max: 6 };
export const elapsed: Promise<number> = delay.fixedDelay({ ms: 10, returnElapsed: true }).promise;
export const done: Promise<void> = delay.fixedDelay({ ms: 10 }).promise;
export const options: delay.FixedDelayProps = { ms: 10, breakAt: 5 };
export const count: Promise<number> = delay.fixedRepeater({
  callback: async () => {},
  ms: 10,
  times: 2,
}).promise;
export const repeaterProps: delay.FixedRepeaterProps = { callback: () => {}, ms: 10, times: 2 };

// @ts-expect-error min must be a number
math.randomInt({ min: "1" });
// @ts-expect-error the bounds of clamp go in the options
math.clamp(15, 0, 10);
// @ts-expect-error decimalPlaces goes in the options of round
math.round(1.005, 2);
// @ts-expect-error the bounds of randomFloat go in the props
math.randomFloat(1, 2);
// @ts-expect-error the bounds of secureRandomInt go in the props
math.secureRandomInt(1, 6);
// @ts-expect-error sum was removed in 0.3.0: sumDecimal and sumBinary replace it
math.sum([0.1, 0.2, 0.3]);
// @ts-expect-error sumDecimal takes an array, not a typed array
math.sumDecimal(new Float64Array(2));
// @ts-expect-error ms is required
delay.fixedDelay({});

// The subpaths have the same functions and types as the root namespaces
export const subpathClamped: number = clamp(15, bounds);
export const subpathBounds: ClampOptions = bounds;
export const sameClamp: typeof math.clamp = clamp;
// An optional bound may be undefined (exactOptionalPropertyTypes is on)
declare const maybeBound: number | undefined;
export const forwardedBounds: ClampOptions = { min: maybeBound, max: maybeBound };
export const subpathRoundedValue: number = round(1.005, places);
export const subpathPlaces: RoundOptions = places;
export const sameRound: typeof math.round = round;
declare const maybePlaces: number | undefined;
export const forwardedPlaces: RoundOptions = { decimalPlaces: maybePlaces };
export const subpathFloat: number = randomFloat(floatRange);
export const subpathFloatRange: RandomFloatProps = floatRange;
export const sameRandomFloat: typeof math.randomFloat = randomFloat;
export const forwardedFloatRange: RandomFloatProps = { min: maybeBound, max: maybeBound };
export const forwardedRange: RandomIntProps = { min: maybeBound, max: maybeBound };
export const subpathCode: number = secureRandomInt(secureRange);
export const subpathSecureRange: SecureRandomIntProps = secureRange;
export const sameSecureRandomInt: typeof math.secureRandomInt = secureRandomInt;
export const forwardedSecureRange: SecureRandomIntProps = { min: maybeBound, max: maybeBound };
declare const readonlyValues: readonly number[];
export const binaryTotal: number = math.sumBinary([0.1, 0.2] as const);
export const subpathBinaryAverage: number = meanBinary(readonlyValues);
export const subpathBinaryMiddle: number = medianBinary(readonlyValues);
export const sameBinaries: [typeof math.sumBinary, typeof math.meanBinary, typeof math.medianBinary] = [
  sumBinary,
  meanBinary,
  medianBinary,
];
// @ts-expect-error sumBinary takes an array, not a Set
sumBinary(new Set([1]));
export const decimalTotal: number = math.sumDecimal([0.1, 0.2] as const);
export const subpathDecimalAverage: number = meanDecimal(readonlyValues);
export const sameDecimals: [typeof math.sumDecimal, typeof math.meanDecimal, typeof math.medianDecimal] = [
  sumDecimal,
  meanDecimal,
  medianDecimal,
];
export const subpathDecimalMiddle: number = medianDecimal(readonlyValues);
// @ts-expect-error meanDecimal takes numbers, not their text
meanDecimal(["0.1"]);
export const subpathRoll: number = randomInt({ min: 1, max: 6 });
export const subpathRounded: number = formatNumber({ number: 1.005, decimalPlaces: 2 });
export const subpathFormatProps: FormatNumberProps = formatProps;
export const subpathFormatted: number = formatNumber(subpathFormatProps);
export const subpathRange: RandomIntProps = range;
export const rootRange: math.RandomIntProps = subpathRange;
export const subpathElapsed: Promise<number> = fixedDelay({ ms: 10, returnElapsed: true }).promise;
export const subpathDone: Promise<void> = fixedDelay({ ms: 10 }).promise;
export const subpathOptions: FixedDelayProps = options;
export const subpathCount: Promise<number> = fixedRepeater({ callback: () => {}, ms: 10, times: 2 }).promise;
export const subpathRepeaterProps: FixedRepeaterProps = repeaterProps;
export const subpathRepeated: Promise<number> = fixedRepeater(subpathRepeaterProps).promise;
export const sameFunctions: [typeof math.randomInt, typeof delay.fixedRepeater] = [randomInt, fixedRepeater];

// @ts-expect-error max must be a number
randomInt({ max: "6" });
// @ts-expect-error times is required
fixedRepeater({ callback: () => {}, ms: 10 });

// sleep and signals. This consumer has neither the DOM nor the Node.js
// typings, so the package's declarations must not use the global
// AbortSignal (they are checked too: skipLibCheck is false). Any object with
// the members of AbortSignalLike is a signal.
// @ts-expect-error nothing declares AbortSignal here
export type NoGlobalAbortSignal = AbortSignal;
declare const maybeSignal: delay.AbortSignalLike | undefined;
export const signal: delay.AbortSignalLike = { aborted: false, addEventListener() {}, removeEventListener() {} };
export const subpathSignal: AbortSignalLike = signal;
export const slept: Promise<void> = delay.sleep(10);
export const sleptWithSignal: Promise<void> = delay.sleep(10, { signal });
export const sleepOptions: SleepOptions = { signal: maybeSignal };
export const subpathSlept: Promise<void> = sleep(10, sleepOptions);
export const abortableElapsed: Promise<number> = delay.fixedDelay({ ms: 10, returnElapsed: true, signal }).promise;
export const abortableDone: Promise<void> = fixedDelay({ ms: 10, signal: maybeSignal }).promise;
export const abortableCount: Promise<number> = fixedRepeater({ callback: () => {}, ms: 10, times: 2, signal }).promise;
export const sameSleep: typeof delay.sleep = sleep;

// @ts-expect-error ms is the first argument of sleep, not a prop
sleep({ ms: 10 });
// @ts-expect-error a signal needs aborted
sleep(10, { signal: { addEventListener() {}, removeEventListener() {} } });
`;

// The declaration files each mode must use: CommonJS modes the .d.ts files,
// ESM modes the .d.mts files, for the root and for every subpath. node10
// ignores "exports" and finds the subpaths through "typesVersions".
const TYPE_MODES = [
  { label: "node16 CommonJS", file: "consumer.cts", module: "node16", resolution: "node16", extension: "d.ts" },
  { label: "node16 ESM", file: "consumer.mts", module: "node16", resolution: "node16", extension: "d.mts" },
  { label: "bundler", file: "consumer.ts", module: "esnext", resolution: "bundler", extension: "d.mts" },
  { label: "node10", file: "consumer-node10.ts", module: "commonjs", resolution: "node10", extension: "d.ts" },
];

function indent(text, lines = 25) {
  const all = String(text).split(/\r?\n/);
  const shown = all.slice(0, lines);
  if (all.length > lines) shown.push(`... (${all.length - lines} more lines)`);
  return shown.map((line) => `       ${line}`).join("\n");
}

const failed = [];

function passed(label, detail) {
  console.log(`  ok  ${label}${detail ? `: ${detail}` : ""}`);
  return true;
}

function failedWith(label, error) {
  failed.push(label);
  console.log(`  FAIL ${label}`);
  console.log(indent(error instanceof Error ? error.message : error));
  return false;
}

// Runs one check and prints its result; a failure does not stop the others
function step(label, check) {
  try {
    return passed(label, check());
  } catch (error) {
    return failedWith(label, error);
  }
}

// The same, for a check that returns a promise
async function stepAsync(label, check) {
  try {
    return passed(label, await check());
  } catch (error) {
    return failedWith(label, error);
  }
}

const work = mkdtempSync(join(tmpdir(), "tssuper-smoke-"));

try {
  let info;
  step("pack", () => {
    const packed = JSON.parse(npm(["pack", "--json", "--pack-destination", work], packageDir));
    // npm 10 and 11 print an array, npm 12 an object keyed by package name
    info = Array.isArray(packed) ? packed[0] : Object.values(packed)[0];
    return `${info.id} (${info.files.length} files)`;
  });

  // Without a tarball nothing else can run, and without the installed
  // package only the checks of the tarball and of package.json can
  let installed = false;
  if (info) {
    step("tarball contents", () => {
      const files = info.files.map((file) => file.path);
      const unexpected = files.filter((file) => !file.startsWith("dist/") && !METADATA.has(file));
      if (unexpected.length > 0) throw new Error(`unexpected files: ${unexpected.join(", ")}`);
      const missing = entryFiles(manifest).filter((file) => !files.includes(file));
      if (missing.length > 0) throw new Error(`files referenced by package.json are missing: ${missing.join(", ")}`);
      return "only dist and metadata, and every file package.json points to";
    });

    step("exports map and sideEffects", () => {
      // Each subpath is listed by name: no "./*" pattern that would expose
      // any file of dist
      const expected = [".", ...Object.keys(MODULES).map((module) => `./${module}`), "./package.json"].sort();
      const actual = Object.keys(manifest.exports ?? {}).sort();
      if (actual.join() !== expected.join()) {
        throw new Error(`exports: expected ${expected.join(", ")}, found ${actual.join(", ")}`);
      }
      // Lets bundlers drop a module that is imported but not used
      if (manifest.sideEffects !== false) {
        throw new Error(`sideEffects must be false, found ${JSON.stringify(manifest.sideEffects)}`);
      }
      return `${expected.join(", ")}; sideEffects false`;
    });

    step("runtime dependencies", () => {
      for (const field of ["dependencies", "peerDependencies", "optionalDependencies"]) {
        const names = Object.keys(manifest[field] ?? {});
        if (names.length > 0) throw new Error(`${field} must be empty, found: ${names.join(", ")}`);
      }
      return "none";
    });

    installed = step("install", () => {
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
      return "offline, in a temporary project";
    });
  }

  if (installed) {
    writeFileSync(join(work, "check.cjs"), CHECKS);
    const consumers = [
      ["require: root", "require-root.cjs", REQUIRE_ROOT, "CommonJS build, exports, calls and errors"],
      ["require: subpaths", "require-subpaths.cjs", REQUIRE_SUBPATHS, "named exports, calls and errors, same functions as the root"],
      ["import: root", "import-root.mjs", IMPORT_ROOT, "ESM build, exports, calls and errors"],
      ["import: subpaths", "import-subpaths.mjs", IMPORT_SUBPATHS, "named exports, calls and errors, same functions as the root"],
    ];
    for (const [label, file, code, detail] of consumers) {
      step(label, () => {
        writeFileSync(join(work, file), code);
        node([file, manifest.version], work);
        return detail;
      });
    }

    for (const mode of TYPE_MODES) {
      step(`types (${mode.label})`, () => {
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
              // A common setting that the signal types must allow: an
              // optional signal is forwarded as it is ({ signal: maybeSignal })
              exactOptionalPropertyTypes: true,
              noEmit: true,
              // Check the package's own declaration files too
              skipLibCheck: false,
              // Neither the Node.js nor the DOM typings
              types: [],
            },
            files: [mode.file],
          })
        );
        let listed;
        try {
          listed = node([tsc, "-p", config, "--listFiles"], work);
        } catch (error) {
          // Keep the compiler errors, not the list of every file it read
          const message = error instanceof Error ? error.message : String(error);
          throw new Error(
            message
              .split(/\r?\n/)
              .filter((line) => !/^(?:[A-Za-z]:)?[\\/].*\.[cm]?ts$/.test(line))
              .join("\n")
          );
        }
        const declarations = listed
          .split(/\r?\n/)
          .map((line) => /[\\/]tssuper[\\/]dist[\\/](.+\.d\.m?ts)$/.exec(line)?.[1].replaceAll("\\", "/"))
          .filter((file) => file !== undefined);
        // A .d.ts file in an ESM mode, or the other way around, means the
        // compiler mixed the CommonJS and the ESM declarations
        const otherKind = declarations.filter((file) => !file.endsWith(`.${mode.extension}`));
        const entries = declarations.filter((file) => /^(?:[^/]+\/)?index\.d\.m?ts$/.test(file)).sort();
        const expected = ["index", ...Object.keys(MODULES).map((module) => `${module}/index`)]
          .map((file) => `${file}.${mode.extension}`)
          .sort();
        if (otherKind.length > 0 || entries.join() !== expected.join()) {
          throw new Error(
            `expected ${expected.map((file) => `dist/${file}`).join(", ")}; ` +
              `the compiler used: ${declarations.map((file) => `dist/${file}`).join(", ") || "none"}`
          );
        }
        return expected.map((file) => `dist/${file}`).join(", ");
      });
    }

    // Each bundle is built twice, with the same tree-shaking: fully minified,
    // for its size, and with the names kept, to find the code it kept
    const bundleOf = (code, options) =>
      loadEsbuild().buildSync({
        stdin: { contents: code, resolveDir: work, sourcefile: "entry.mjs", loader: "js" },
        bundle: true,
        write: false,
        format: "esm",
        platform: "browser",
        logLevel: "silent",
        ...options,
      }).outputFiles[0].text;

    // The sizes of each bundle, for the ceilings below
    const measured = new Map();
    for (const bundle of BUNDLES) {
      step(`tree-shaking (${bundle.label})`, () => {
        const sizes = sizesOf(bundleOf(bundle.code, { minify: true }));
        measured.set(bundle, sizes);
        const output = bundleOf(bundle.code, { minifySyntax: true, minifyWhitespace: true });
        const problems = markerProblems(output, bundle);
        if (problems.length > 0) throw new Error(problems.join("\n"));
        return `${sizes.minified} bytes minified, keeps ${keptBy(output).join(", ")}`;
      });
    }

    const sizesFor = (bundle) => {
      const sizes = measured.get(bundle);
      if (!sizes) throw new Error(`${bundle.label} was not built (see its tree-shaking check)`);
      return sizes;
    };

    for (const [module, claim] of Object.entries(SIZE_CLAIMS.root)) {
      const bundle = BUNDLES.find((candidate) => candidate.root && candidate.module === module);
      step(`size (root, ${module})`, () => checkSizes(bundle.label, sizesFor(bundle), claim));
    }

    step("size (one function, from its subpath)", () => {
      const problems = [];
      let largest;
      for (const bundle of BUNDLES.filter((candidate) => !candidate.root)) {
        try {
          const sizes = sizesFor(bundle);
          checkSizes(bundle.label, sizes, SIZE_CLAIMS.subpath);
          if (!largest || sizes.minified > largest.sizes.minified) largest = { bundle, sizes };
        } catch (error) {
          problems.push(error instanceof Error ? error.message : String(error));
        }
      }
      if (problems.length > 0) throw new Error(problems.join("\n"));
      return `the largest, ${largest.bundle.label}: ${checkSizes(largest.bundle.label, largest.sizes, SIZE_CLAIMS.subpath)}`;
    });

    // Rollup resolves the package through its exports map, with the import
    // condition, by a plugin of its own; the files of dist import each other
    // by relative paths, which Rollup resolves without help. A warning is an
    // error: an import left unresolved would make a smaller bundle
    const installedDir = join(work, "node_modules", ...manifest.name.split("/"));
    const rollupOf = async (code) => {
      const build = await loadRollup()({
        input: "entry.mjs",
        onwarn: (warning) => {
          throw new Error(`Rollup: ${warning.message}`);
        },
        plugins: [
          {
            name: "tssuper-exports",
            resolveId(source) {
              if (source === "entry.mjs") return "\0entry.mjs";
              if (source !== manifest.name && !source.startsWith(`${manifest.name}/`)) return null;
              const target = manifest.exports[`.${source.slice(manifest.name.length)}`]?.import?.default;
              if (typeof target !== "string") throw new Error(`${source} is not in the exports map`);
              return join(installedDir, target);
            },
            load(id) {
              return id === "\0entry.mjs" ? code : null;
            },
          },
        ],
      });
      try {
        const { output } = await build.generate({ format: "es" });
        return output[0].code;
      } finally {
        await build.close();
      }
    };

    await stepAsync(`Rollup tree-shaking (${ROLLUP_ROOT.label})`, async () => {
      const output = loadEsbuild().transformSync(await rollupOf(ROLLUP_ROOT.code), {
        minifySyntax: true,
        minifyWhitespace: true,
        format: "esm",
      }).code;
      const problems = markerProblems(output, ROLLUP_ROOT);
      if (problems.length > 0) throw new Error(problems.join("\n"));
      return `keeps ${keptBy(output).join(", ")}`;
    });

    await stepAsync("size (Rollup, a sleep call without options, from /delay)", async () => {
      const output = loadEsbuild().transformSync(await rollupOf(ROLLUP_SLEEP), { minify: true, format: "esm" }).code;
      return checkSizes("the sleep call without options", sizesOf(output), SIZE_CLAIMS.rollupSleep);
    });
  }
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 3 });
}

if (failed.length === 0) {
  console.log("smoke: passed");
} else {
  console.log(`smoke: failed (${failed.join("; ")})`);
  process.exitCode = 1;
}
