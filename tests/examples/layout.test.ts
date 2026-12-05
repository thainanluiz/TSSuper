/**
 * Where the examples are: a folder per exported function,
 * examples/<module>/<function>/, with its examples numbered from 01 without
 * gaps (01-basic.ts, 02-..., from the most basic use to the most advanced).
 *
 * No link of a published version may break: every path in examples/ that a
 * published version links to (from its type declarations, its README and the
 * CHANGELOG) stays. Next to the folders, an index file of comments only points to a
 * folder; the folder of a removed function keeps only a README.md that points
 * to the folders of its replacements. tests/examples/run.mjs runs the
 * examples; this only checks where they are.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, test } from "vitest";
import { tssuper } from "../helpers/subject";

const examplesDir = join(__dirname, "../../examples");

// Exported functions without a folder of examples, and why
const WITHOUT_FOLDER: Record<string, string> = {
  "math.formatNumber": "deprecated: its index file points to the folder of math.round",
};

// Every path in examples/ that a published version links to, a folder with a
// trailing /: from the type declarations and the README, which go in the
// package (the @see of each function names its folder), and from the
// CHANGELOG of v0.1.0 to v0.3.2, which links to main. A new release that
// links to a new path adds it here.
const PUBLISHED = [
  "async/debounce/",
  "async/mapLimit/",
  "async/retry/",
  "async/throttle/",
  "async/timeout/",
  "delay/fixedDelay/",
  "delay/fixedDelay.ts",
  "delay/fixedRepeater/",
  "delay/fixedRepeater.ts",
  "delay/fixedRepeaterAsync.ts",
  "delay/sleep/",
  "delay/sleep.ts",
  "is/assert/",
  "is/isArray/",
  "is/isDefined/",
  "is/isNonNullable/",
  "is/isPlainObject/",
  "math/clamp/",
  "math/clamp.ts",
  "math/formatNumber.ts",
  "math/mean/",
  "math/mean.ts",
  "math/meanBinary/",
  "math/meanDecimal/",
  "math/median/",
  "math/median.ts",
  "math/medianBinary/",
  "math/medianDecimal/",
  "math/randomFloat/",
  "math/randomFloat.ts",
  "math/randomInt/",
  "math/randomInt.ts",
  "math/round/",
  "math/round.ts",
  "math/round/06-replace-format-number.ts",
  "math/secureRandomInt/",
  "math/secureRandomInt.ts",
  "math/sum/",
  "math/sum.ts",
  "math/sumBinary/",
  "math/sumDecimal/",
];

// The published folders of functions removed since (sum, mean and median in
// 0.3.0): each keeps only a README.md, which points to the folders of what
// replaces the function
const REMOVED_FOLDERS = ["math/mean/", "math/median/", "math/sum/"];

// The index files: the published files next to the folders of a module
const INDEX_FILES = PUBLISHED.filter((path) => /^[^/]+\/[^/]+\.ts$/.test(path));

// The files in examples/ itself, besides the folders of the modules
const AT_THE_ROOT = ["README.md", "tsconfig.json"];

// 01-basic.ts, 05-with-timeout-and-abort.ts
const EXAMPLE_NAME = /^(\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.ts$/;

type Module = keyof typeof tssuper;
const MODULES = Object.keys(tssuper).sort() as Module[];

/** The exported functions of a module, by name. */
function functionsOf(module: Module): string[] {
  return Object.entries(tssuper[module])
    .filter(([, value]) => typeof value === "function")
    .map(([name]) => name)
    .sort();
}

const isFolder = (path: string) => existsSync(path) && statSync(path).isDirectory();
const entries = (folder: string) => (isFolder(folder) ? readdirSync(folder).sort() : []);
const pad = (number: number) => String(number).padStart(2, "0");

/** The folders of examples that exist, as paths in examples/ (math/round). */
function functionFolders(): string[] {
  return MODULES.flatMap((module) =>
    functionsOf(module)
      .filter((name) => isFolder(join(examplesDir, module, name)))
      .map((name) => `${module}/${name}`)
  );
}

/** The folders of its module that a text names as examples/<module>/<function>/. */
function namedFolders(module: string, text: string): string[] {
  return functionFolders().filter((folder) => folder.startsWith(`${module}/`) && text.includes(`examples/${folder}/`));
}

describe("examples layout", () => {
  test("should have a folder of examples for each exported function", () => {
    const missing: string[] = [];
    for (const module of MODULES) {
      for (const name of functionsOf(module)) {
        if (`${module}.${name}` in WITHOUT_FOLDER) continue;
        if (!isFolder(join(examplesDir, module, name))) missing.push(`examples/${module}/${name}/`);
      }
    }
    expect(missing).toEqual([]);
  });

  test("should number the examples of each folder from 01, without gaps", () => {
    const problems: string[] = [];
    for (const folder of functionFolders()) {
      const numbers: number[] = [];
      for (const file of entries(join(examplesDir, folder))) {
        const match = EXAMPLE_NAME.exec(file);
        if (match) numbers.push(Number(match[1]));
        else problems.push(`examples/${folder}/${file}: not named NN-description.ts (two digits, then lowercase words joined by -)`);
      }
      const expected = numbers.map((_, index) => index + 1);
      if (numbers.length === 0) {
        problems.push(`examples/${folder}/: no example`);
      } else if (numbers.join() !== expected.join()) {
        problems.push(`examples/${folder}/: numbered ${numbers.map(pad).join(", ")}, not 01 to ${pad(numbers.length)}`);
      }
    }
    expect(problems).toEqual([]);
  });

  test("should keep nothing else in examples/", () => {
    const unexpected: string[] = [];
    for (const entry of entries(examplesDir)) {
      if (AT_THE_ROOT.includes(entry) || MODULES.includes(entry as Module)) continue;
      unexpected.push(`examples/${entry}: not a module`);
    }
    for (const module of MODULES) {
      const functions = functionsOf(module);
      for (const entry of entries(join(examplesDir, module))) {
        const path = `${module}/${entry}`;
        if (isFolder(join(examplesDir, path))) {
          if (!functions.includes(entry) && !REMOVED_FOLDERS.includes(`${path}/`)) {
            unexpected.push(`examples/${path}/: no exported function ${module}.${entry}`);
          }
        } else if (!INDEX_FILES.includes(path)) {
          unexpected.push(`examples/${path}: only the index files that published versions link to sit next to the folders`);
        }
      }
    }
    expect(unexpected).toEqual([]);
  });

  test("should keep every path that published versions link to", () => {
    const missing = PUBLISHED.filter((path) => {
      const full = join(examplesDir, path);
      return path.endsWith("/") ? !isFolder(full) : !existsSync(full) || isFolder(full);
    }).map((path) => `examples/${path}`);
    expect(missing).toEqual([]);
  });

  test("should keep only comments in an index file, pointing to a folder of its module", () => {
    const problems: string[] = [];
    for (const path of INDEX_FILES) {
      const [module = ""] = path.split("/");
      if (!existsSync(join(examplesDir, path))) continue;
      const text = readFileSync(join(examplesDir, path), "utf8");
      const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS);
      if (file.statements.length > 0) problems.push(`examples/${path}: has code, but an index file has only comments`);
      if (namedFolders(module, text).length === 0) problems.push(`examples/${path}: names no folder of examples/${module}/`);
    }
    expect(problems).toEqual([]);
  });

  test("should keep only a README.md in the folder of a removed function, pointing to a folder of its module", () => {
    const problems: string[] = [];
    for (const folder of REMOVED_FOLDERS) {
      const [module = ""] = folder.split("/");
      const full = join(examplesDir, folder);
      if (!isFolder(full)) continue;
      const files = entries(full);
      if (files.join() !== "README.md") problems.push(`examples/${folder}: keeps ${files.join(", ") || "nothing"}, not only README.md`);
      if (!files.includes("README.md")) continue;
      const text = readFileSync(join(full, "README.md"), "utf8");
      if (namedFolders(module, text).length === 0) problems.push(`examples/${folder}README.md: names no folder of examples/${module}/`);
    }
    expect(problems).toEqual([]);
  });

  test("should name only modules, functions and paths that fit, in its lists", () => {
    const names = MODULES.flatMap((module) => functionsOf(module).map((name) => `${module}.${name}`));
    expect(Object.keys(WITHOUT_FOLDER).filter((name) => !names.includes(name))).toEqual([]);
    expect(PUBLISHED.filter((path) => !MODULES.includes(path.split("/")[0] as Module))).toEqual([]);
    // A removed folder is a published one, of a function that no longer exists
    expect(REMOVED_FOLDERS.filter((folder) => !PUBLISHED.includes(folder))).toEqual([]);
    expect(REMOVED_FOLDERS.filter((folder) => names.includes(folder.slice(0, -1).replace("/", ".")))).toEqual([]);
  });
});
