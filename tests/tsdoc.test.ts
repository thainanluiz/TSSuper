/**
 * Guards for the TSDoc in src/ that the API reference generator does not
 * enforce: a JSDoc type in braces after `@param`, `@returns` or `@throws`
 * (dropped without a warning, and with it the error class of a `@throws`),
 * a public export without `@since`, and the `@deprecated` marks.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, test } from "vitest";
import { tssuper } from "./helpers/subject";

const root = join(__dirname, "..");
const src = join(root, "src");

/** `path:line`, relative to the repository and with forward slashes. */
const where = (path: string, line: number) =>
  `${relative(root, path).split("\\").join("/")}:${line}`;

// A type in braces right after the tag. {@link …} (and @linkcode and
// @linkplain) is an inline tag, not a type, so it stays allowed
const TYPED_TAG = /@(param|returns|throws)\s*\{(?!@link)/;

// The modules users import; their exports are the public API
const MODULES = {
  async: "src/async/index.ts",
  delay: "src/delay/index.ts",
  is: "src/is/index.ts",
  math: "src/math/index.ts",
};

const VERSION = /^\d+\.\d+\.\d+$/;

// The exports marked @deprecated, as module.name, with what each mark must
// say. Deprecating an export is a decision of its own (docs/versioning.md),
// so the list is explicit: a mark lost by accident fails here, and so does a
// new one until it is listed
const DEPRECATED: Record<string, readonly string[]> = {
  "math.FormatNumberProps": ["{@link round}", "{@link RoundOptions}", "1.0.0"],
  "math.formatNumber": ["{@link round}", "1.0.0"],
};

/**
 * The declarations a user sees: the overload signatures of a function that
 * has them (its implementation is not part of the API), or else every
 * declaration of the symbol.
 */
function publicDeclarations(symbol: ts.Symbol): ts.Declaration[] {
  const declarations = symbol.getDeclarations() ?? [];
  const overloads = declarations.filter(
    (declaration) =>
      ts.isFunctionDeclaration(declaration) && declaration.body === undefined
  );
  return overloads.length > 0 ? overloads : declarations;
}

/** The text of each `@<name>` tag of a declaration. */
function tagTexts(declaration: ts.Declaration, name: string): string[] {
  return ts
    .getJSDocTags(declaration)
    .filter((tag) => tag.tagName.text === name)
    .map((tag) => ts.getTextOfJSDocComment(tag.comment)?.trim() ?? "");
}

/** Where a declaration starts, as `path:line`. */
function locate(declaration: ts.Declaration): string {
  const file = declaration.getSourceFile();
  const { line } = file.getLineAndCharacterOfPosition(declaration.getStart(file));
  return where(file.fileName, line + 1);
}

type PublicExport = {
  module: string;
  name: string;
  isValue: boolean;
  declarations: ts.Declaration[];
};

let publicApi: PublicExport[] | undefined;

/**
 * Every export of the modules, with the declarations a user sees. A
 * re-export is resolved to the declaration it comes from. Built once, with
 * the compiler settings of src/tsconfig.json.
 */
function exportsOfModules(): PublicExport[] {
  if (publicApi !== undefined) return publicApi;

  const config = ts.getParsedCommandLineOfConfigFile(
    join(src, "tsconfig.json"),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
        throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
      },
    }
  );
  if (config === undefined) throw new Error("src/tsconfig.json could not be read");

  const program = ts.createProgram(
    Object.values(MODULES).map((file) => join(root, file)),
    config.options
  );
  const checker = program.getTypeChecker();
  const found: PublicExport[] = [];

  for (const [module, file] of Object.entries(MODULES)) {
    const sourceFile = program.getSourceFile(join(root, file));
    const moduleSymbol = sourceFile && checker.getSymbolAtLocation(sourceFile);
    if (!moduleSymbol) throw new Error(`${file} is not a module`);

    for (const exported of checker.getExportsOfModule(moduleSymbol)) {
      const symbol =
        exported.flags & ts.SymbolFlags.Alias
          ? checker.getAliasedSymbol(exported)
          : exported;
      found.push({
        module,
        name: exported.name,
        isValue: (symbol.flags & ts.SymbolFlags.Value) !== 0,
        declarations: publicDeclarations(symbol),
      });
    }
  }

  publicApi = found;
  return found;
}

describe("TSDoc in src", () => {
  test("should not put a type in braces after @param, @returns or @throws", () => {
    const found: string[] = [];
    const files = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".ts"))
      .sort();

    for (const file of files) {
      const path = join(src, file);
      readFileSync(path, "utf8")
        .split(/\r?\n/)
        .forEach((line, index) => {
          if (TYPED_TAG.test(line)) {
            found.push(`${where(path, index + 1)} ${line.replace(/^\s*\*?\s*/, "")}`);
          }
        });
    }

    expect(found).toEqual([]);
  });

  test("should give every export of the modules one @since version", () => {
    const values: Record<string, string[]> = { async: [], delay: [], is: [], math: [] };
    const missing: string[] = [];

    for (const { module, name, isValue, declarations } of exportsOfModules()) {
      if (isValue) values[module]?.push(name);
      if (declarations.length === 0) {
        missing.push(`${MODULES[module as keyof typeof MODULES]} ${name} has no declaration to check`);
      }
      for (const declaration of declarations) {
        const versions = tagTexts(declaration, "since");
        if (versions.length === 1 && VERSION.test(versions[0] ?? "")) continue;

        const foundText = versions.length === 0 ? "none" : versions.map((v) => `"${v}"`).join(", ");
        missing.push(`${locate(declaration)} ${module}.${name} needs one @since <version>, found ${foundText}`);
      }
    }

    // The walk sees the same functions as the modules at run time, so an
    // export it fails to reach cannot pass unchecked
    expect(values["async"]?.sort()).toEqual(Object.keys(tssuper.async).sort());
    expect(values["delay"]?.sort()).toEqual(Object.keys(tssuper.delay).sort());
    expect(values["is"]?.sort()).toEqual(Object.keys(tssuper.is).sort());
    expect(values["math"]?.sort()).toEqual(Object.keys(tssuper.math).sort());

    expect(missing).toEqual([]);
  }, 30_000);

  // A guard narrows only the value given to it, and .filter(guard) passes
  // the index as a second argument: one parameter, a type predicate on it,
  // and no @throws, since a guard never throws. An assertion function
  // declared as a const without a type gives TS2775 where it is called, so
  // assert is a function declaration
  test("should declare the guards and the assertion of is as functions that narrow", () => {
    const names: string[] = [];
    const problems: string[] = [];

    for (const { module, name, isValue, declarations } of exportsOfModules()) {
      if (module !== "is" || !isValue) continue;
      names.push(name);
      for (const declaration of declarations) {
        const at = `${locate(declaration)} is.${name}`;
        if (!ts.isFunctionDeclaration(declaration)) {
          problems.push(`${at} must be a function declaration`);
          continue;
        }
        const [first, ...others] = declaration.parameters;
        const predicate = declaration.type !== undefined && ts.isTypePredicateNode(declaration.type) ? declaration.type : undefined;
        const onFirst =
          first !== undefined &&
          predicate !== undefined &&
          ts.isIdentifier(first.name) &&
          ts.isIdentifier(predicate.parameterName) &&
          predicate.parameterName.text === first.name.text;
        if (name.startsWith("is")) {
          if (first === undefined || others.length > 0) problems.push(`${at} must take one parameter`);
          if (predicate === undefined || predicate.assertsModifier !== undefined || !onFirst) {
            problems.push(`${at} must return a type predicate on its parameter`);
          }
          if (tagTexts(declaration, "throws").length > 0) problems.push(`${at} never throws, so it has no @throws`);
        } else if (name.startsWith("assert")) {
          if (predicate?.assertsModifier === undefined || !onFirst) problems.push(`${at} must assert its first parameter`);
          if (tagTexts(declaration, "throws").length === 0) problems.push(`${at} must say what it throws with @throws`);
        } else {
          problems.push(`${at}: a function of is starts with is or assert`);
        }
      }
    }

    expect(names.sort()).toEqual(["assert", "isArray", "isDefined", "isNonNullable", "isPlainObject"]);
    expect(problems).toEqual([]);
  }, 30_000);

  test("should keep @deprecated, with a link to what to use instead, on the deprecated exports only", () => {
    const deprecated: string[] = [];
    const problems: string[] = [];

    for (const { module, name, declarations } of exportsOfModules()) {
      const marks = declarations.map((declaration) => tagTexts(declaration, "deprecated"));
      if (marks.every((texts) => texts.length === 0)) continue;

      deprecated.push(`${module}.${name}`);
      // Every declaration (every overload) carries one mark, with a {@link}
      // to what to use instead, and says what the list above asks of it
      declarations.forEach((declaration, index) => {
        const texts = marks[index] ?? [];
        const text = texts[0] ?? "";
        if (texts.length !== 1 || !text.includes("{@link ")) {
          problems.push(`${locate(declaration)} ${module}.${name} needs one @deprecated with a {@link} to its replacement`);
          return;
        }
        // TypeScript gives a link back as "{@link round }", or with its
        // display text: each one becomes "{@link round}" here
        const said = text.replace(/\{@link\s+([^\s|}]+)[^}]*\}/g, "{@link $1}");
        for (const words of DEPRECATED[`${module}.${name}`] ?? []) {
          if (!said.includes(words)) problems.push(`${locate(declaration)} ${module}.${name}: its @deprecated should say ${words}`);
        }
      });
    }

    expect(deprecated.sort()).toEqual(Object.keys(DEPRECATED).sort());
    expect(problems).toEqual([]);
  }, 30_000);
});
