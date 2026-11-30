/**
 * Compiles the ```ts code blocks of the documentation as a user would write
 * them: the blocks in the comments of src/ (each `@example` and the other
 * blocks the API reference shows), README.md and FUNCTIONS.md. The package's
 * import paths point to src/, so no build is needed. Lines with `require()`
 * are left out (the smoke test checks CommonJS). Running the blocks and
 * comparing their output is not done here.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, test } from "vitest";

const root = join(__dirname, "..");
const toPosix = (path: string) => path.replace(/\\/g, "/");
const read = (file: string) => readFileSync(join(root, file), "utf8");

const MARKDOWN = ["README.md", "FUNCTIONS.md"];
const SOURCES = readdirSync(join(root, "src"), { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".ts"))
  .map((file) => toPosix(join("src", file)))
  .sort();

const FENCE_OPEN = /^\s*```(?:ts|typescript)\s*$/;
const FENCE_CLOSE = /^\s*```\s*$/;

/** A code block; `line` is the line of its first code line in `file`. */
type Block = { file: string; line: number; lines: string[] };

/** The ```ts blocks among `lines`, where `lines[0]` is line `firstLine` of `file`. */
function blocksIn(file: string, lines: string[], firstLine: number): Block[] {
  const blocks: Block[] = [];
  let open: Block | undefined;
  lines.forEach((text, index) => {
    if (open === undefined) {
      if (FENCE_OPEN.test(text)) open = { file, line: firstLine + index + 1, lines: [] };
    } else if (FENCE_CLOSE.test(text)) {
      blocks.push(open);
      open = undefined;
    } else {
      open.lines.push(text);
    }
  });
  if (open !== undefined) throw new Error(`${file}:${open.line - 1} the code block is never closed`);
  return blocks;
}

/** Each `/** *\/` comment of a source file, as lines without the leading `*`. */
function comments(file: string): { firstLine: number; lines: string[] }[] {
  const text = read(file);
  return [...text.matchAll(/\/\*\*[\s\S]*?\*\//g)].map((match) => ({
    firstLine: text.slice(0, match.index ?? 0).split("\n").length,
    lines: match[0].split(/\r?\n/).map((line) => line.replace(/^\s*\/?\*+\/?\s?/, "")),
  }));
}

const BLOCKS: Block[] = [
  ...MARKDOWN.flatMap((file) => blocksIn(file, read(file).split(/\r?\n/), 1)),
  ...SOURCES.flatMap((file) =>
    comments(file).flatMap(({ firstLine, lines }) => blocksIn(file, lines, firstLine))
  ),
];

// The public import paths, as package.json exports them
const PATHS = {
  "@thainanluiz/tssuper": ["./src/index.ts"],
  "@thainanluiz/tssuper/math": ["./src/math/index.ts"],
  "@thainanluiz/tssuper/delay": ["./src/delay/index.ts"],
  "@thainanluiz/tssuper/async": ["./src/async/index.ts"],
};

// The blocks must compile where users run the library, in the strictest
// common settings
const ENVIRONMENTS = [
  ["with the Node.js typings", { lib: ["es2022"], types: ["node"] }],
  ["with the DOM typings", { lib: ["es2022", "dom"], types: [] }],
] as const;

// Each block becomes a virtual file next to the tests; nothing is written
const virtualPath = (index: number) => toPosix(join(root, "tests", "doc-blocks", `block${index}.ts`));

/** Compiles every block and returns the errors as `file:line TScode: message`. */
function compile(environment: object): string[] {
  const parsed = ts.parseJsonConfigFileContent(
    {
      compilerOptions: {
        target: "es2022",
        module: "esnext",
        moduleResolution: "bundler",
        strict: true,
        exactOptionalPropertyTypes: true,
        noUncheckedIndexedAccess: true,
        noEmit: true,
        skipLibCheck: true,
        paths: PATHS,
        ...environment,
      },
      files: [],
    },
    ts.sys,
    root
  );
  // TS18002: the empty files list above, which is on purpose
  const optionErrors = parsed.errors.filter((error) => error.code !== 18002);
  if (optionErrors.length > 0) {
    throw new Error(optionErrors.map((e) => ts.flattenDiagnosticMessageText(e.messageText, "\n")).join("\n"));
  }

  // Lines with require() become empty, so the line numbers stay the same;
  // `export {}` makes every block a module of its own
  const virtual = new Map(
    BLOCKS.map((block, index) => [
      virtualPath(index),
      {
        block,
        source: `${block.lines.map((line) => (line.includes("require(") ? "" : line)).join("\n")}\nexport {};\n`,
      },
    ])
  );

  const host = ts.createCompilerHost(parsed.options, true);
  const { fileExists, readFile, getSourceFile } = host;
  const find = (fileName: string) => virtual.get(toPosix(fileName));
  host.getCurrentDirectory = () => root;
  host.fileExists = (fileName) => find(fileName) !== undefined || fileExists.call(host, fileName);
  host.readFile = (fileName) => find(fileName)?.source ?? readFile.call(host, fileName);
  host.getSourceFile = (fileName, languageVersion, ...rest) => {
    const file = find(fileName);
    return file !== undefined
      ? ts.createSourceFile(fileName, file.source, languageVersion)
      : getSourceFile.call(host, fileName, languageVersion, ...rest);
  };

  const program = ts.createProgram([...virtual.keys()], parsed.options, host);
  return ts.getPreEmitDiagnostics(program).flatMap((diagnostic) => {
    const message = `TS${diagnostic.code}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n")}`;
    if (diagnostic.file === undefined) return [message];
    const file = find(diagnostic.file.fileName);
    if (file === undefined) return []; // an error in src/ itself is the typecheck's job
    const { line } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
    return [`${file.block.file}:${file.block.line + line} ${message}`];
  });
}

describe("code blocks in the docs", () => {
  test("should find a ts block in README.md, FUNCTIONS.md and every @example", () => {
    for (const file of MARKDOWN) {
      expect(BLOCKS.filter((block) => block.file === file).length, file).toBeGreaterThan(0);
    }

    // An @example without a ```ts block would not be compiled at all. The
    // block may follow a caption; the section ends at the next tag
    const unchecked: string[] = [];
    for (const file of SOURCES) {
      for (const { firstLine, lines } of comments(file)) {
        lines.forEach((text, index) => {
          if (!/^\s*@example\b/.test(text)) return;
          const rest = lines.slice(index + 1);
          const end = rest.findIndex((line) => /^\s*@\w+/.test(line));
          const section = end === -1 ? rest : rest.slice(0, end);
          if (!section.some((line) => FENCE_OPEN.test(line))) {
            unchecked.push(`${file}:${firstLine + index} @example without a \`\`\`ts block`);
          }
        });
      }
    }
    expect(unchecked).toEqual([]);
  });

  test.each(ENVIRONMENTS)(
    "should compile every block %s",
    (_label, environment) => {
      expect(compile(environment)).toEqual([]);
    },
    60_000
  );
});
