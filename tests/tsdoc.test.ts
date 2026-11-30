/**
 * Guards for the TSDoc in src/ that the API reference generator does not
 * enforce: a JSDoc type in braces after `@param`, `@returns` or `@throws`
 * (dropped without a warning, and with it the error class of a `@throws`),
 * and a public export without `@since`.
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
const MODULES = { math: "src/math/index.ts", delay: "src/delay/index.ts" };

const VERSION = /^\d+\.\d+\.\d+$/;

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

  test("should give every export of math and delay one @since version", () => {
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
    const values: Record<string, string[]> = {};
    const missing: string[] = [];

    for (const [name, file] of Object.entries(MODULES)) {
      const sourceFile = program.getSourceFile(join(root, file));
      const moduleSymbol = sourceFile && checker.getSymbolAtLocation(sourceFile);
      if (!moduleSymbol) throw new Error(`${file} is not a module`);

      const moduleValues: string[] = [];
      values[name] = moduleValues;
      for (const exported of checker.getExportsOfModule(moduleSymbol)) {
        // A re-export is checked at the declaration it comes from
        const symbol =
          exported.flags & ts.SymbolFlags.Alias
            ? checker.getAliasedSymbol(exported)
            : exported;
        if (symbol.flags & ts.SymbolFlags.Value) moduleValues.push(exported.name);

        const declarations = publicDeclarations(symbol);
        if (declarations.length === 0) {
          missing.push(`${file} ${exported.name} has no declaration to check`);
        }
        for (const declaration of declarations) {
          const versions = ts
            .getJSDocTags(declaration)
            .filter((tag) => tag.tagName.text === "since")
            .map((tag) => ts.getTextOfJSDocComment(tag.comment)?.trim() ?? "");
          if (versions.length === 1 && VERSION.test(versions[0] ?? "")) continue;

          const declarationFile = declaration.getSourceFile();
          const { line } = declarationFile.getLineAndCharacterOfPosition(
            declaration.getStart(declarationFile)
          );
          const foundText = versions.length === 0 ? "none" : versions.map((v) => `"${v}"`).join(", ");
          missing.push(
            `${where(declarationFile.fileName, line + 1)} ${name}.${exported.name} needs one @since <version>, found ${foundText}`
          );
        }
      }
    }

    // The walk sees the same functions as the modules at run time, so an
    // export it fails to reach cannot pass unchecked
    expect(values["math"]?.sort()).toEqual(Object.keys(tssuper.math).sort());
    expect(values["delay"]?.sort()).toEqual(Object.keys(tssuper.delay).sort());

    expect(missing).toEqual([]);
  }, 30_000);
});
