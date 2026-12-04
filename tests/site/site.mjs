/**
 * Checks the built documentation site (npm run docs:build writes it to
 * docs/.vitepress/dist) as GitHub Pages serves it, under /TSSuper/:
 *
 * - pages: every page of the site map is there, with a reference page per
 *   module and an example page per folder of examples;
 * - links: every link of every page leads to a page of the site and, with a
 *   #fragment, to an anchor on it; every file a page loads is there;
 * - anchors: a page that shows a file of the repository (a page of docs/, or
 *   a file it includes whole or by region) has every anchor GitHub gives that
 *   part of the file, so the same #anchor works on GitHub and on the site;
 * - examples: the page of a folder of examples shows each of its files, in
 *   order, with its description from examples/README.md;
 * - repository: every link to the site in the repository (README.md,
 *   package.json, src/ and the rest) leads to a page and anchor of the site.
 *
 * Links to other sites are not followed: they would make the check depend on
 * the network.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { idsIn, linksIn, pageUrl, proseOf, resolve, servedFile, textOf } from "./html.mjs";
import { explicitAnchors, headingText, headings, includes, region } from "./markdown.mjs";

/** The address of the site, and its base path. */
export const SITE_URL = "https://thainanluiz.github.io/TSSuper/";
export const BASE = "/TSSuper/";

/** Where npm run docs:build writes the site, from the root of the repository. */
export const DIST = "docs/.vitepress/dist";

/**
 * The pages of the site map, as addresses from the base ("" is the home
 * page). The reference page of each module and the page of each folder of
 * examples come from the repository (see expectedPages).
 */
export const PAGES = [
  "",
  "guide/",
  "guide/getting-started",
  "guide/runtime-support",
  "guide/versioning",
  "migration/",
  "migration/0.1.0",
  "api/",
  "examples/",
  "changelog",
  "404.html",
];

// Pages whose Markdown the build makes, so it is not in docs/: the file of the
// repository each one shows whole
const GENERATED = [{ page: "examples/", source: "examples/README.md" }];

const toPosix = (path) => path.replace(/\\/g, "/");
const read = (root, file) => readFileSync(join(root, file), "utf8");
const squash = (text) => text.replace(/\s+/g, "");

/** The files under `dir` (from `root`), recursively, as sorted paths from the root; [] when `dir` is not there. */
function filesUnder(root, dir) {
  if (!existsSync(join(root, dir))) return [];
  return readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
    .map((file) => toPosix(join(dir, file)))
    .filter((file) => statSync(join(root, file)).isFile())
    .sort();
}

/** The modules with a reference page: the folders of src/ with a docs.ts, which TypeDoc documents. */
export function apiModules(root) {
  return readdirSync(join(root, "src"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(root, "src", entry.name, "docs.ts")))
    .map((entry) => entry.name)
    .sort();
}

/** The folders of examples, as `<module>/<function>`: those with numbered files (01-basic.ts…). */
export function exampleFolders(root) {
  return [...new Set(filesUnder(root, "examples").flatMap((file) => /^examples\/([^/]+\/[^/]+)\/\d{2}-[^/]+\.ts$/.exec(file)?.[1] ?? []))];
}

/** The numbered files of a folder of examples, in order, as paths from examples/. */
export function exampleFiles(root, folder) {
  return filesUnder(root, `examples/${folder}`)
    .filter((file) => /\/\d{2}-[^/]+\.ts$/.test(file))
    .map((file) => file.slice("examples/".length));
}

/** The description of each file of examples, from the tables of examples/README.md, by its path from examples/. */
export function exampleDescriptions(root) {
  const rows = read(root, "examples/README.md").split(/\r?\n/);
  return new Map(
    rows.flatMap((row) => {
      const match = /^\|\s*\[[^\]]*\]\(([^)]+\.ts)\)\s*\|\s*(.+?)\s*\|\s*$/.exec(row);
      return match === null ? [] : [[match[1], headingText(match[2])]];
    })
  );
}

/** Every page the site must have, as addresses from the base. */
export function expectedPages(root) {
  return [
    ...PAGES,
    ...apiModules(root).map((module) => `api/${module}`),
    ...exampleFolders(root).map((folder) => `examples/${folder}`),
  ];
}

/** The address of the page a Markdown file of docs/ becomes: api/README.md is the index of api/. */
export function pageOf(file) {
  const path = file.slice("docs/".length).replace(/(^|\/)(?:index|README)\.md$/, "$1").replace(/\.md$/, "");
  return path;
}

/**
 * What each page shows of the repository, as `{ page, source, region }`: a
 * page of docs/ shows its own text (source: itself) and each file it includes,
 * whole (region undefined) or by region.
 */
export function shownParts(root) {
  const pages = filesUnder(root, "docs").filter((file) => file.endsWith(".md") && !file.startsWith("docs/.vitepress/"));
  const parts = pages.flatMap((file) => [
    { page: pageOf(file), source: file, region: undefined },
    ...includes(read(root, file)).map(({ path, region: name }) => ({
      page: pageOf(file),
      source: posix.normalize(posix.join(posix.dirname(file), path)),
      region: name,
    })),
  ]);
  const covered = new Set(parts.map(({ page }) => page));
  return [...parts, ...GENERATED.filter(({ page }) => !covered.has(page)).map((part) => ({ ...part, region: undefined }))];
}

/**
 * The anchors GitHub gives a part of a file, as `{ line, anchor, text }`: its
 * headings (numbered as in the whole file) and its own `<a id>`. A page's own
 * text leaves out its include lines, which GitHub does not show either.
 */
export function anchorsOf(markdown, name) {
  const lines = name === undefined ? undefined : region(markdown, name);
  if (name !== undefined && lines === undefined) return undefined;
  const inside = ({ line }) => lines === undefined || (line >= lines.first && line <= lines.last);
  return [
    ...headings(markdown).filter(inside),
    ...explicitAnchors(markdown).filter(inside).map((anchor) => ({ ...anchor, text: `<a id="${anchor.anchor}">` })),
  ].filter(({ anchor }) => anchor !== "");
}

/**
 * Every link to the site in the files of the repository that can hold one, as
 * `{ file, line, url }`: the Markdown files of the root, package.json, src/,
 * examples/ and the pages of docs/.
 */
export function siteLinks(root) {
  const files = [
    ...readdirSync(root)
      .filter((file) => file.endsWith(".md") || file === "package.json")
      .sort(),
    ...filesUnder(root, "src").filter((file) => file.endsWith(".ts")),
    ...filesUnder(root, "examples").filter((file) => /\.(?:ts|md)$/.test(file)),
    ...filesUnder(root, "docs").filter((file) => file.endsWith(".md") && !file.startsWith("docs/.vitepress/")),
  ];
  const pattern = new RegExp(`${SITE_URL.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}[^\\s)"'<>\`\\]]*`, "g");
  return files.flatMap((file) =>
    read(root, file)
      .split(/\r?\n/)
      .flatMap((text, index) => [...text.matchAll(pattern)].map((match) => ({ file, line: index + 1, url: match[0] })))
  );
}

/** Reads the pages of the site once: their files, ids, links and text. */
function loadSite(dist) {
  const files = filesUnder(dist, ".").map((file) => file.replace(/^\.\//, ""));
  const html = new Map(files.filter((file) => file.endsWith(".html")).map((file) => [file, read(dist, file)]));
  const cache = new Map();
  const page = (file) => {
    if (!cache.has(file)) {
      const text = html.get(file) ?? "";
      cache.set(file, {
        ids: idsIn(text),
        links: linksIn(text),
        text: squash(textOf(text)),
        prose: squash(proseOf(text)),
      });
    }
    return cache.get(file);
  };
  return { html, page };
}

/** Where `url`, a link of the page at address `from`, leads, or the problem with it. */
function follow(site, dist, url, from) {
  const target = resolve(url, from, BASE);
  if (target.kind === "external") return undefined;
  if (target.kind === "problem") return target.problem;
  const file = servedFile(dist, target.path);
  if (file === undefined) return `leads to nothing: GitHub Pages serves no file at ${BASE}${target.path}`;
  if (target.fragment !== "" && file.endsWith(".html") && !site.page(file).ids.has(target.fragment)) {
    return `leads to no anchor: ${file} has no id "${target.fragment}"`;
  }
  return undefined;
}

/**
 * Checks the site built at `dist` against the repository at `root`. Returns
 * the problems found, by check; every list is empty for a good site.
 */
export function checkSite({ root, dist }) {
  if (!existsSync(dist)) {
    return {
      build: [`${toPosix(dist)} does not exist: build the site first, with npm run docs:build`],
      pages: [],
      links: [],
      anchors: [],
      examples: [],
      repository: [],
    };
  }
  const site = loadSite(dist);
  const problems = { build: [], pages: [], links: [], anchors: [], examples: [], repository: [] };

  for (const page of expectedPages(root)) {
    if (servedFile(dist, page) === undefined) problems.pages.push(`${BASE}${page} is missing: no file serves it`);
  }

  for (const file of site.html.keys()) {
    const from = pageUrl(file, BASE);
    const seen = new Set();
    for (const { tag, url } of site.page(file).links) {
      if (seen.has(url)) continue;
      seen.add(url);
      const problem = follow(site, dist, url, from);
      if (problem !== undefined) problems.links.push(`${file}: <${tag}> ${url} ${problem}`);
    }
  }

  for (const { page, source, region: name } of shownParts(root)) {
    const file = servedFile(dist, page);
    if (file === undefined) continue; // a page left out of the build; the pages check covers the site map
    const shown = name === undefined ? source : `${source}, region ${name}`;
    if (!existsSync(join(root, source))) {
      problems.anchors.push(`${file} shows ${source}, which does not exist`);
      continue;
    }
    const anchors = anchorsOf(read(root, source), name);
    if (anchors === undefined) {
      problems.anchors.push(`${file} shows ${shown}, which ${source} does not mark`);
      continue;
    }
    for (const { line, anchor, text } of anchors) {
      if (!site.page(file).ids.has(anchor)) {
        problems.anchors.push(`${file} lacks #${anchor}: it shows ${shown}, and GitHub gives that anchor to ${source}:${line} (${text})`);
      }
    }
  }

  const descriptions = exampleDescriptions(root);
  for (const folder of exampleFolders(root)) {
    const file = servedFile(dist, `examples/${folder}`);
    if (file === undefined) continue; // reported by the pages check
    // A description often repeats the first comment of its code, so it is
    // looked for outside the code blocks
    const { text, prose } = site.page(file);
    let after = 0;
    for (const example of exampleFiles(root, folder)) {
      const description = descriptions.get(example);
      if (description === undefined) {
        problems.examples.push(`examples/README.md has no description of ${example}`);
      } else if (!prose.includes(squash(description))) {
        problems.examples.push(`${file} does not show the description of ${example}: "${description}"`);
      }
      const at = text.indexOf(squash(read(root, `examples/${example}`)), after);
      if (at === -1) {
        problems.examples.push(
          text.includes(squash(read(root, `examples/${example}`)))
            ? `${file} shows the code of ${example} out of order`
            : `${file} does not show the code of ${example}`
        );
      } else {
        after = at;
      }
    }
  }

  for (const { file, line, url } of siteLinks(root)) {
    const problem = follow(site, dist, `${BASE}${url.slice(SITE_URL.length)}`, BASE);
    if (problem !== undefined) problems.repository.push(`${file}:${line} links to ${url}, which ${problem}`);
  }

  return problems;
}

