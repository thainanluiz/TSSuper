/** A code block; `line` is the line of its first code line in `file`. */
export type Block = { file: string; line: number; lines: string[] };

export declare const MARKDOWN: string[];
export declare const UNCHECKED_DOCS: string[];
export declare function docPages(root: string): string[];
export declare function markdownFiles(root: string): string[];
export declare function opensBlock(line: string): boolean;
export declare function sourceFiles(root: string): string[];
export declare function blocksIn(file: string, lines: string[], firstLine: number): Block[];
export declare function lineInFile(block: Block, line: number): number;
export declare function commentsIn(text: string): { firstLine: number; lines: string[] }[];
export declare function docBlocks(root: string): Block[];
