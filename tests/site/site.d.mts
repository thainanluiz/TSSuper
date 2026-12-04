/** The problems found in the site, by check; every list is empty for a good site. */
export type Problems = {
  build: string[];
  pages: string[];
  links: string[];
  anchors: string[];
  examples: string[];
  repository: string[];
};

/** A part of a file of the repository that a page of the site shows; `region` is undefined for the whole file. */
export type Part = { page: string; source: string; region: string | undefined };

export declare const SITE_URL: string;
export declare const BASE: string;
export declare const DIST: string;
export declare const PAGES: string[];
export declare function apiModules(root: string): string[];
export declare function exampleFolders(root: string): string[];
export declare function exampleFiles(root: string, folder: string): string[];
export declare function exampleDescriptions(root: string): Map<string, string>;
export declare function expectedPages(root: string): string[];
export declare function pageOf(file: string): string;
export declare function shownParts(root: string): Part[];
export declare function anchorsOf(
  markdown: string,
  name: string | undefined
): { line: number; anchor: string; text: string }[] | undefined;
export declare function siteLinks(root: string): { file: string; line: number; url: string }[];
export declare function checkSite(options: { root: string; dist: string }): Problems;
