/**
 * Compiles the ```ts code blocks of the documentation as a user would write
 * them: the blocks in the comments of src/ (each `@example` and the other
 * blocks the API reference shows), README.md, FUNCTIONS.md and the pages of
 * docs/ that the documentation site shows (docBlocks.mjs lists the folders of
 * docs/ left out, and why). The package's import paths point to src/, so no
 * build is needed. Lines with `require()` are left out (the smoke test checks
 * CommonJS). The blocks with a `// =>` comment also run, with their output
 * checked, in `npm run test:examples` (tests/examples/run.mjs), which needs
 * the build.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import ts from "typescript";
import { describe, expect, test } from "vitest";
import {
  MARKDOWN,
  blocksIn,
  commentsIn,
  docBlocks,
  docPages,
  lineInFile,
  markdownFiles,
  opensBlock,
  sourceFiles,
  type Block,
} from "./examples/docBlocks.mjs";

const root = join(__dirname, "..");
const toPosix = (path: string) => path.replace(/\\/g, "/");
const read = (file: string) => readFileSync(join(root, file), "utf8");

const SOURCES = sourceFiles(root);
const BLOCKS: Block[] = docBlocks(root);

// The public import paths, as package.json exports them
const PATHS = {
  "@thainanluiz/tssuper": ["./src/index.ts"],
  "@thainanluiz/tssuper/math": ["./src/math/index.ts"],
  "@thainanluiz/tssuper/delay": ["./src/delay/index.ts"],
  "@thainanluiz/tssuper/async": ["./src/async/index.ts"],
  "@thainanluiz/tssuper/is": ["./src/is/index.ts"],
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
      for (const { firstLine, lines } of commentsIn(read(file))) {
        lines.forEach((text, index) => {
          if (!/^\s*@example\b/.test(text)) return;
          const rest = lines.slice(index + 1);
          const end = rest.findIndex((line) => /^\s*@\w+/.test(line));
          const section = end === -1 ? rest : rest.slice(0, end);
          if (!section.some(opensBlock)) {
            unchecked.push(`${file}:${firstLine + index} @example without a \`\`\`ts block`);
          }
        });
      }
    }
    expect(unchecked).toEqual([]);
  });

  // run.mjs reports a problem of a block at file:line, from these lines
  test("should give each block the line of its first code line", () => {
    const source = [
      'import { x } from "y";',
      "",
      "/**",
      " * Text",
      " *",
      " * @example",
      " * ```ts",
      " * one();",
      " * two();",
      " * ```",
      " */",
    ].join("\n");
    const blocks = commentsIn(source).flatMap(({ firstLine, lines }) => blocksIn("x.ts", lines, firstLine));
    expect(blocks).toEqual([{ file: "x.ts", line: 8, lines: ["one();", "two();"] }]);
    // two(); is line 2 of the block's code, and line 9 of the file
    expect(blocks.map((block) => [lineInFile(block, 1), lineInFile(block, 2)])).toEqual([[8, 9]]);

    const markdown = ["# Title", "", "```ts", "three();", "```"];
    expect(blocksIn("X.md", markdown, 1)).toEqual([{ file: "X.md", line: 4, lines: ["three();"] }]);
    expect(MARKDOWN).toEqual(["README.md", "FUNCTIONS.md"]);
  });

  test("should read the pages of docs/, but not the reference, the migration guides, the example pages or the site's files", () => {
    const dir = mkdtempSync(join(tmpdir(), "tssuper-docs-"));
    try {
      for (const file of [
        "docs/index.md",
        "docs/guide/getting-started.md",
        "docs/api/math.md",
        "docs/migration/0.1.0.md",
        "docs/examples/math/clamp.md",
        "docs/.vitepress/cache/notes.md",
        "docs/guide/notes.txt",
      ]) {
        mkdirSync(dirname(join(dir, file)), { recursive: true });
        writeFileSync(join(dir, file), "");
      }
      expect(docPages(dir)).toEqual(["docs/guide/getting-started.md", "docs/index.md"]);
      expect(markdownFiles(dir)).toEqual(["README.md", "FUNCTIONS.md", "docs/guide/getting-started.md", "docs/index.md"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }

    // In this repository: the versioning policy is read, the reference is not
    const pages = docPages(root);
    expect(pages).toContain("docs/versioning.md");
    expect(pages.filter((file) => /^docs\/(api|migration|examples|\.vitepress)\//.test(file))).toEqual([]);
  });

  test("should throw for a code block that is never closed", () => {
    expect(() => blocksIn("X.md", ["", "```ts", "four();"], 1)).toThrow("X.md:2 the code block is never closed");
  });

  test.each(ENVIRONMENTS)(
    "should compile every block %s",
    (_label, environment) => {
      expect(compile(environment)).toEqual([]);
    },
    60_000
  );
});
