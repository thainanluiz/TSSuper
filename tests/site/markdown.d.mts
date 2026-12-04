/** A heading of a Markdown file; `line` counts from 1, `anchor` is the one GitHub gives it. */
export type Heading = { line: number; level: number; text: string; anchor: string };

export declare function decodeEntities(text: string): string;
export declare function githubSlug(text: string): string;
export declare function headingText(markdown: string): string;
export declare function headings(markdown: string): Heading[];
export declare function explicitAnchors(markdown: string): { line: number; anchor: string }[];
export declare function githubAnchors(markdown: string): Set<string>;
export declare function region(markdown: string, name: string): { first: number; last: number } | undefined;
export declare function includes(markdown: string): { line: number; path: string; region: string | undefined }[];
