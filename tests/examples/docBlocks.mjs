/**
 * Finds the ```ts code blocks of the documentation: the blocks in the
 * comments of src/ (each `@example` and the other blocks the API reference
 * shows), README.md, FUNCTIONS.md and the pages of docs/ that the site shows.
 * tests/docBlocks.test.ts compiles every block; run.mjs runs the ones with a
 * `// =>` comment.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** The Markdown files of the root whose blocks are checked. */
export const MARKDOWN = ["README.md", "FUNCTIONS.md"];

/**
 * The folders of docs/ whose blocks are not checked here:
 * - docs/api, made from the comments of src/, whose blocks are checked there;
 * - docs/migration, whose guides show the code of older versions on purpose;
 * - docs/examples, the site's pages of examples/, which the typecheck and
 *   run.mjs check;
 * - docs/.vitepress, the site's own files and its build.
 */
export const UNCHECKED_DOCS = ["docs/api/", "docs/migration/", "docs/examples/", "docs/.vitepress/"];

const FENCE_OPEN = /^\s*```(?:ts|typescript)\s*$/;
const FENCE_CLOSE = /^\s*```\s*$/;

const toPosix = (path) => path.replace(/\\/g, "/");

/** Whether a line opens a ```ts block. */
export function opensBlock(line) {
  return FENCE_OPEN.test(line);
}

/** The .ts files of src/, as paths from the root, sorted. */
export function sourceFiles(root) {
  return readdirSync(join(root, "src"), { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .map((file) => toPosix(join("src", file)))
    .sort();
}

/** The pages of docs/ whose blocks are checked (see UNCHECKED_DOCS), as paths from the root, sorted. */
export function docPages(root) {
  if (!existsSync(join(root, "docs"))) return [];
  return readdirSync(join(root, "docs"), { recursive: true, encoding: "utf8" })
    .map((file) => toPosix(join("docs", file)))
    .filter((file) => file.endsWith(".md") && !UNCHECKED_DOCS.some((folder) => file.startsWith(folder)))
    .sort();
}

/** The Markdown files whose blocks are checked: README.md, FUNCTIONS.md, then the pages of docs/. */
export function markdownFiles(root) {
  return [...MARKDOWN, ...docPages(root)];
}

/** The ```ts blocks among `lines`, where `lines[0]` is line `firstLine` of `file`. */
export function blocksIn(file, lines, firstLine) {
  const blocks = [];
  let open;
  lines.forEach((text, index) => {
    if (open === undefined) {
      if (opensBlock(text)) open = { file, line: firstLine + index + 1, lines: [] };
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

/** The line in its file of line `line` (from 1) of a block's code. */
export function lineInFile(block, line) {
  return block.line + line - 1;
}

/** Each `/** *\/` comment of a source text, as lines without the leading `*`. */
export function commentsIn(text) {
  return [...text.matchAll(/\/\*\*[\s\S]*?\*\//g)].map((match) => ({
    firstLine: text.slice(0, match.index ?? 0).split("\n").length,
    lines: match[0].split(/\r?\n/).map((line) => line.replace(/^\s*\/?\*+\/?\s?/, "")),
  }));
}

/** Every code block of the documentation, the Markdown files first. */
export function docBlocks(root) {
  const read = (file) => readFileSync(join(root, file), "utf8");
  return [
    ...markdownFiles(root).flatMap((file) => blocksIn(file, read(file).split(/\r?\n/), 1)),
    ...sourceFiles(root).flatMap((file) =>
      commentsIn(read(file)).flatMap(({ firstLine, lines }) => blocksIn(file, lines, firstLine))
    ),
  ];
}
