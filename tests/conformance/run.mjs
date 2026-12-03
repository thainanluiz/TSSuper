/**
 * Runs the conformance checks (checks.mjs) against the package as it gets
 * published: packed with `npm pack` (or a tarball given with --tarball),
 * installed from the tarball in a temporary project, and loaded by its name
 * there.
 *
 * - On Node.js, Bun and Deno, with import (entry.mjs, the ESM build) and with
 *   require (entry.cjs, the CommonJS build).
 * - In Chromium, Firefox and WebKit, through Playwright, in two pages: one
 *   with the package bundled by esbuild, as a bundler user gets it, and one
 *   with the ESM files of dist as they are, mapped by an import map, as a CDN
 *   serves them (browser.mjs). A small static server serves the project.
 *
 * Usage: node tests/conformance/run.mjs [--all] [--runtime <name>]... [--tarball <file>]
 * - With no option, each runtime and browser that is installed runs, and one
 *   that isn't is skipped with a warning.
 * - --all, as in CI: every runtime and browser must run, and a missing one
 *   fails.
 * - --runtime picks some (node, bun, deno, chromium, firefox, webkit; repeat
 *   it for more than one), and each one picked must run.
 * - --tarball tests that tarball instead of packing this checkout (the publish
 *   workflow passes the one it publishes).
 *
 * Where each one comes from: Node.js is this one; Bun and Deno are looked up
 * on the PATH, or at the path in CONFORMANCE_BUN or CONFORMANCE_DENO. Chromium
 * is the Chrome or Edge installed on the machine, or else the Chromium of
 * Playwright; Firefox and WebKit are the builds of Playwright, downloaded with
 * `npx playwright-core install firefox webkit`.
 *
 * Each run on a runtime must end within 30 seconds: the checks of an abort use
 * 60-second timers, so a timer left behind fails it. Each page must finish its
 * checks within 30 seconds too. Without --tarball it tests `dist` as it is, so
 * build first (`npm run test:conformance` does). The package has no
 * dependencies, so the tarball is installed offline.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const TIMEOUT_MS = 30_000;
const FILES = ["checks.mjs", "entry.mjs", "entry.cjs", "browser.mjs"];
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
const BROWSERS = ["chromium", "firefox", "webkit"];
// The installed browsers that stand for Chromium, in order: Chrome (the one
// on the CI runner), then Edge (always there on Windows)
const CHROMIUM_CHANNELS = [
  ["chrome", "Chrome"],
  ["msedge", "Edge"],
];
const PAGES = ["bundle", "importmap"];

function fail(message) {
  console.error(`conformance: ${message}`);
  process.exit(1);
}

function parseArgs(args) {
  const targets = [...Object.keys(RUNTIMES), ...BROWSERS];
  const picked = [];
  let all = false;
  let tarball = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--all") all = true;
    else if (args[i] === "--runtime" && targets.includes(args[i + 1])) picked.push(args[++i]);
    else if (args[i] === "--tarball" && args[i + 1] !== undefined) tarball = resolve(args[++i]);
    else fail(`unknown option ${args[i]} ${args[i + 1] ?? ""}`.trim() + `; use --all, --runtime <${targets.join("|")}> or --tarball <file>`);
  }
  return { names: picked.length > 0 ? [...new Set(picked)] : targets, required: all || picked.length > 0, tarball };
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

let failed = 0;

// A runtime or browser that is not installed: a failure when it is required,
// a warning otherwise
function missing(name, hint) {
  if (required) {
    failed++;
    console.log(`  FAIL ${name}: ${hint}`);
  } else {
    console.log(`  skip ${name}: ${hint}`);
  }
}

// One line per run; the whole output, or the failed checks, when it failed
function print(target, label, ms, summary, problem, details) {
  if (problem === null) {
    console.log(`  ok   ${target}, ${label}: ${summary} (${ms} ms)`);
  } else {
    failed++;
    console.log(`  FAIL ${target}, ${label}: ${problem} (${ms} ms)`);
    if (details) console.log(indent(details));
  }
}

// Runs one entry file on one runtime
function runEntry(command, args, cwd) {
  const started = Date.now();
  const result = spawnSync(command, args, { cwd, env, encoding: "utf8", timeout: TIMEOUT_MS });
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  const ms = Date.now() - started;
  // The last line of a run names the runtime, its version and the counts
  const summary = output.trim().split(/\r?\n/).at(-1) ?? "";
  if (result.error?.code === "ETIMEDOUT") {
    return { ms, summary, output, problem: `did not end within ${TIMEOUT_MS / 1000} s: a check is stuck, or a timer was left behind` };
  }
  if (result.error) return { ms, summary, output, problem: result.error.message };
  if (result.status !== 0) return { ms, summary, output, problem: `exited with code ${result.status}` };
  return { ms, summary, output, problem: null };
}

function runRuntime(name, work) {
  const { find, args } = RUNTIMES[name];
  const command = find();
  if (command === null) {
    missing(name, `not found on the PATH; install it, or set CONFORMANCE_${name.toUpperCase()} to its path`);
    return;
  }
  for (const [entry, label] of ENTRIES) {
    const { ms, summary, output, problem } = runEntry(command, args(entry), work);
    print(name, label, ms, summary, problem, output || "(no output)");
  }
}

// The import map of the package: each name it exports (the root and each
// subpath) to its ESM file in node_modules, read from its exports map
function importMap(work) {
  const manifest = JSON.parse(readFileSync(join(work, "node_modules/@thainanluiz/tssuper/package.json"), "utf8"));
  const imports = {};
  for (const [subpath, conditions] of Object.entries(manifest.exports)) {
    const file = typeof conditions?.import === "string" ? conditions.import : conditions?.import?.default;
    if (typeof file !== "string") continue;
    imports[manifest.name + subpath.slice(1)] = `/node_modules/${manifest.name}/${file.slice(2)}`;
  }
  return { imports };
}

// A page that records errors and unhandled rejections, then loads the checks.
// An error that a check catches on purpose, with preventDefault(), is left
// out: that check listens after this script, so the recorder waits a task
const page = (head) =>
  "<!doctype html><meta charset=\"utf-8\"><title>conformance</title>" +
  "<script>window.__errors = [];" +
  "addEventListener(\"error\", (event) => setTimeout(() => { if (!event.defaultPrevented) __errors.push(String(event.message)); }));" +
  "addEventListener(\"unhandledrejection\", (event) => __errors.push(\"unhandled rejection: \" + String(event.reason?.message ?? event.reason)));" +
  `</script>${head}`;

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".map": "application/json" };

// Serves the temporary project on a free port of 127.0.0.1, with the two pages
async function serve(work) {
  const pages = {
    "/bundle.html": page('<script type="module" src="/bundle.js"></script>'),
    "/importmap.html": page(
      `<script type="importmap">${JSON.stringify(importMap(work))}</script><script type="module" src="/browser.mjs"></script>`
    ),
  };
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    if (path in pages) return response.writeHead(200, { "content-type": "text/html" }).end(pages[path]);
    const file = join(work, normalize(path));
    if (!file.startsWith(work + sep) || !existsSync(file)) return response.writeHead(404).end();
    try {
      response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((done) => server.close(done)) };
}

// Starts a browser: { browser, label }, or { hint } if it is not installed
async function launch(playwright, name) {
  const notInstalled = (error) => /not found|isn't installed|doesn't exist|not installed/i.test(String(error?.message));
  if (name === "chromium") {
    for (const [channel, label] of CHROMIUM_CHANNELS) {
      try {
        const browser = await playwright.chromium.launch({ channel });
        return { browser, label: `${label} ${browser.version()}` };
      } catch (error) {
        if (!notInstalled(error)) throw error;
      }
    }
  }
  const type = playwright[name];
  if (!existsSync(type.executablePath())) {
    return {
      hint:
        (name === "chromium" ? "no Chrome or Edge installed, and " : "") +
        `the ${name} of Playwright is not downloaded: run npx playwright-core install ${name}`,
    };
  }
  const browser = await type.launch();
  const names = { chromium: "Chromium", firefox: "Firefox", webkit: "WebKit" };
  return { browser, label: `${names[name]} ${browser.version()}` };
}

// Opens one page and waits for its checks, or for its first error: a module
// that fails to load, or a rejection nobody handles
async function runPage(browser, url) {
  const started = Date.now();
  const tab = await browser.newPage();
  try {
    await tab.goto(url);
    await tab.waitForFunction(() => window.__conformance !== undefined || window.__errors.length > 0, null, {
      timeout: TIMEOUT_MS,
    });
    const outcome = await tab.evaluate(() => window.__conformance);
    const errors = [...(await tab.evaluate(() => window.__errors)), ...(outcome?.error ? [outcome.error] : [])];
    if (outcome === undefined) {
      return { ms: Date.now() - started, counts: "", problem: "the page failed before its checks ended", details: errors.join("\n") };
    }
    const bad = outcome.results.filter((result) => !result.ok);
    const counts = `${outcome.results.length - bad.length} passed, ${bad.length} failed`;
    const details = [...bad.map((result) => `FAIL ${result.name}: ${result.error}`), ...errors].join("\n");
    return { ms: Date.now() - started, counts, problem: bad.length + errors.length > 0 ? counts : null, details };
  } catch (error) {
    const timedOut = error?.name === "TimeoutError";
    return {
      ms: Date.now() - started,
      counts: "",
      problem: timedOut ? `the checks did not end within ${TIMEOUT_MS / 1000} s` : String(error?.message ?? error),
      details: "",
    };
  } finally {
    await tab.close();
  }
}

async function runBrowsers(names, work) {
  let playwright;
  try {
    playwright = await import("playwright-core");
  } catch {
    for (const name of names) missing(name, "playwright-core is not installed: run npm ci");
    return;
  }
  // The page of the bundle loads the package as a bundler user gets it.
  // esbuild comes with tsup, a devDependency, and is loaded from tsup's own
  // dependencies (as in the smoke test)
  const esbuild = createRequire(join(root, "node_modules", "tsup", "package.json"))("esbuild");
  await esbuild.build({
    entryPoints: [join(work, "browser.mjs")],
    bundle: true,
    format: "esm",
    platform: "browser",
    outfile: join(work, "bundle.js"),
    logLevel: "silent",
  });
  const server = await serve(work);
  try {
    for (const name of names) {
      let launched;
      try {
        launched = await launch(playwright, name);
      } catch (error) {
        print(name, "launch", 0, "", String(error?.message ?? error).split("\n")[0]);
        continue;
      }
      if (!launched.browser) {
        missing(name, launched.hint);
        continue;
      }
      try {
        for (const kind of PAGES) {
          const { ms, counts, problem, details } = await runPage(launched.browser, `${server.origin}/${kind}.html`);
          print(name, kind === "bundle" ? "esbuild bundle" : "import map", ms, `${launched.label}: ${counts}`, problem, details);
        }
      } finally {
        await launched.browser.close();
      }
    }
  } finally {
    await server.close();
  }
}

const { names, required, tarball } = parseArgs(process.argv.slice(2));
if (tarball === null) {
  for (const file of ["dist/index.mjs", "dist/index.js"]) {
    if (!existsSync(join(root, file))) fail(`${file} not found: run \`npm run build\` first`);
  }
} else if (!existsSync(tarball)) {
  fail(`${tarball} not found`);
}

const started = Date.now();
// The real path: on Windows the temporary folder may come as a short 8.3 name,
// which Deno doesn't match against the --allow-read of the real one
const work = realpathSync.native(mkdtempSync(join(tmpdir(), "tssuper-conformance-")));
try {
  let filename;
  if (tarball === null) {
    const packed = JSON.parse(npm(["pack", "--json", "--pack-destination", work], root));
    // npm 10 and 11 print an array, npm 12 an object keyed by package name
    filename = (Array.isArray(packed) ? packed[0] : Object.values(packed)[0]).filename;
  } else {
    filename = basename(tarball);
    copyFileSync(tarball, join(work, filename));
  }
  writeFileSync(
    join(work, "package.json"),
    JSON.stringify({ name: "tssuper-conformance", version: "0.0.0", private: true, type: "module" }, null, 2)
  );
  npm(["install", `./${filename}`, "--prefix", work, "--offline", "--ignore-scripts", "--no-package-lock"], work);
  for (const file of FILES) copyFileSync(join(here, file), join(work, file));
  const installed = JSON.parse(readFileSync(join(work, "node_modules/@thainanluiz/tssuper/package.json"), "utf8"));
  console.log(
    `conformance: ${installed.name}@${installed.version}, ` +
      `${tarball === null ? "packed from this checkout" : `from ${filename}`}, installed in a temporary project`
  );

  for (const name of names.filter((name) => name in RUNTIMES)) runRuntime(name, work);
  const browsers = names.filter((name) => BROWSERS.includes(name));
  if (browsers.length > 0) await runBrowsers(browsers, work);
} catch (error) {
  failed++;
  console.log(`  FAIL ${error instanceof Error ? error.message : String(error)}`);
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 3 });
}

console.log(`conformance: ${failed === 0 ? "passed" : `${failed} failed`} in ${Date.now() - started} ms`);
process.exitCode = failed === 0 ? 0 : 1;
