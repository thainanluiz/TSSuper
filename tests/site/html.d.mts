/** Where a link leads; see resolve. */
export type Target =
  | { kind: "external" }
  | { kind: "problem"; problem: string }
  | { kind: "internal"; path: string; fragment: string };

export declare function idsIn(html: string): Set<string>;
export declare function linksIn(html: string): { tag: string; url: string }[];
export declare function textOf(html: string): string;
export declare function proseOf(html: string): string;
export declare function pageUrl(file: string, base: string): string;
export declare function resolve(url: string, from: string, base: string): Target;
export declare function servedFile(dist: string, path: string): string | undefined;
