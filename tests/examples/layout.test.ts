/**
 * Where the examples are: a folder per exported function,
 * examples/<module>/<function>/, with its examples numbered from 01 without
 * gaps (01-basic.ts, 02-..., from the most basic use to the most advanced),
 * and, next to the folders, only the index files that the type declarations
 * of published versions link to. tests/examples/run.mjs runs the examples;
 * this only checks where they are.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, test } from "vitest";
import { tssuper } from "../helpers/subject";

const examplesDir = join(__dirname, "../../examples");

// The modules whose examples have not moved to folders yet: their functions
// need no folder, and their index files may still hold code. Remove a module
// once its examples move; a module that is not listed needs folders.
const NOT_MOVED_YET = ["delay", "math"];

// Exported functions without a folder of examples, and why
const WITHOUT_FOLDER: Record<string, string> = {
  "math.formatNumber": "deprecated: its index file points to the folder of math.round",
};

// The example files the type declarations of published versions link to
// (with @see, up to 0.2.1), as paths in examples/. They stay, as index files
// once their module moves, and no other file may sit next to the folders.
const PUBLISHED = [
  "delay/fixedDelay.ts",
  "delay/fixedRepeater.ts",
  "delay/fixedRepeaterAsync.ts",
  "delay/sleep.ts",
  "math/clamp.ts",
  "math/formatNumber.ts",
  "math/mean.ts",
  "math/median.ts",
  "math/randomFloat.ts",
  "math/randomInt.ts",
  "math/round.ts",
  "math/secureRandomInt.ts",
  "math/sum.ts",
];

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

describe("examples layout", () => {
  test("should have a folder of examples for each exported function", () => {
    const missing: string[] = [];
    for (const module of MODULES) {
      if (NOT_MOVED_YET.includes(module)) continue;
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
          if (!functions.includes(entry)) unexpected.push(`examples/${path}/: no exported function ${module}.${entry}`);
        } else if (!PUBLISHED.includes(path)) {
          unexpected.push(`examples/${path}: only the index files that published versions link to sit next to the folders`);
        }
      }
    }
    expect(unexpected).toEqual([]);
  });

  test("should keep every example file that published versions link to", () => {
    const missing = PUBLISHED.filter((path) => !existsSync(join(examplesDir, path))).map((path) => `examples/${path}`);
    expect(missing).toEqual([]);
  });

  test("should keep only comments in an index file, pointing to a folder of its module", () => {
    const problems: string[] = [];
    const folders = functionFolders();
    for (const path of PUBLISHED) {
      const [module] = path.split("/");
      if (NOT_MOVED_YET.includes(module as Module) || !existsSync(join(examplesDir, path))) continue;
      const text = readFileSync(join(examplesDir, path), "utf8");
      const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS);
      if (file.statements.length > 0) problems.push(`examples/${path}: has code, but an index file has only comments`);
      const pointsTo = folders.filter((folder) => folder.startsWith(`${module}/`) && text.includes(`examples/${folder}/`));
      if (pointsTo.length === 0) problems.push(`examples/${path}: names no folder of examples/${module}/`);
    }
    expect(problems).toEqual([]);
  });

  test("should name only modules and functions that exist in its lists", () => {
    const names = MODULES.flatMap((module) => functionsOf(module).map((name) => `${module}.${name}`));
    expect(NOT_MOVED_YET.filter((module) => !MODULES.includes(module as Module))).toEqual([]);
    expect(Object.keys(WITHOUT_FOLDER).filter((name) => !names.includes(name))).toEqual([]);
    expect(PUBLISHED.filter((path) => !MODULES.includes(path.split("/")[0] as Module))).toEqual([]);
  });
});
