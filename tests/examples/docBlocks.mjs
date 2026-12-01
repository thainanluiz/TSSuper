/**
 * Finds the ```ts code blocks of the documentation: the blocks in the
 * comments of src/ (each `@example` and the other blocks the API reference
 * shows), README.md and FUNCTIONS.md. tests/docBlocks.test.ts compiles every
 * block; run.mjs runs the ones with a `// =>` comment.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const MARKDOWN = ["README.md", "FUNCTIONS.md"];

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

/** Every code block of the documentation, README.md and FUNCTIONS.md first. */
export function docBlocks(root) {
  const read = (file) => readFileSync(join(root, file), "utf8");
  return [
    ...MARKDOWN.flatMap((file) => blocksIn(file, read(file).split(/\r?\n/), 1)),
    ...sourceFiles(root).flatMap((file) =>
      commentsIn(read(file)).flatMap(({ firstLine, lines }) => blocksIn(file, lines, firstLine))
    ),
  ];
}
