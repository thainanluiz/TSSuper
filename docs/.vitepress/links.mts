/**
 * Makes the links of the repository's Markdown files work on the site. A
 * relative link is written for GitHub, from the file it is in: FUNCTIONS.md
 * links to `docs/api/math.md#round` and the README to `#runtime-support`. The
 * site shows those files by `<!--@include: path#region-->`, on pages of their
 * own, so each such link is sent to the page that shows what it points to:
 *
 * - a page of docs/ is its own address (`docs/api/math.md#round` is
 *   `/api/math#round`);
 * - a file that pages include, whole or by region, is the page that shows
 *   the part with the anchor (`CHANGELOG.md` is `/changelog`; the
 *   `#runtime-support` of the README is `/guide/runtime-support`, which shows
 *   that section);
 * - a folder of examples is its page, and a file of it the section of that
 *   page with its code;
 * - any other file of the repository, which the site doesn't show, is the
 *   file on GitHub.
 *
 * A link the site shows where GitHub does, such as an anchor of the same part
 * of the file, is left as it is.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { MarkdownRenderer } from "vitepress";
import packageJson from "../../package.json" with { type: "json" };
import { exampleFileRoute, isExampleFolder } from "./examples.mts";
import { anchors, includes, region, type Anchor } from "./markdown.mts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

// The files of the repository on GitHub, for links to files the site doesn't show
const REPOSITORY = packageJson.repository.url.replace(/^git\+/, "").replace(/\.git$/, "");

/** What a page shows of a file: all of it, or the lines of a region. */
interface Part {
  source: string;
  lines: { first: number; last: number } | undefined;
}

/** A page of docs/: its address, its file and what it shows (its own text first). */
interface Page {
  route: string;
  file: string;
  parts: Part[];
}

export interface LinkOptions {
  /** The pages left out of the site, as paths from docs/ (the srcExclude of the config). */
  exclude: string[];
  /** The rewrites of the config, from a path of docs/ to the path it is served at. */
  rewrites: Record<string, string>;
}

const toPosix = (path: string) => path.replace(/\\/g, "/");
const fromRoot = (path: string) => toPosix(relative(ROOT, path)) || ".";
const read = (file: string) => readFileSync(join(ROOT, file), "utf8");

/** The Markdown files under docs/, as paths from the root of the repository, without the config's own folder. */
function markdownFiles(dir = "docs"): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return path === "docs/.vitepress" ? [] : markdownFiles(path);
    return entry.name.endsWith(".md") ? [path] : [];
  });
}

/** The pages of docs/ and what each shows, from their include lines. */
function sitePages({ exclude, rewrites }: LinkOptions): Page[] {
  return markdownFiles()
    .filter((file) => {
      const path = file.slice("docs/".length);
      // A file with [param] in its name is a dynamic route, not a page
      return !exclude.includes(path) && !/\[\w+\]/.test(path);
    })
    .map((file) => {
      const served = rewrites[file.slice("docs/".length)] ?? file.slice("docs/".length);
      const route = `/${served.replace(/(^|\/)index\.md$/, "$1").replace(/\.md$/, "")}`;
      const parts = includes(read(file)).flatMap(({ path, region: name }): Part[] => {
        const source = posix.normalize(posix.join(posix.dirname(file), path));
        if (!existsSync(join(ROOT, source))) return [];
        if (name === undefined) return [{ source, lines: undefined }];
        const lines = region(read(source), name);
        return lines === undefined ? [] : [{ source, lines }];
      });
      return { route, file, parts: [{ source: file, lines: undefined }, ...parts] };
    });
}

const inside = (line: number, { lines }: Part) => lines === undefined || (line >= lines.first && line <= lines.last);

/** Creates the plugin, which reads the pages of docs/ once, when the site is built. */
export function linkPlugin(options: LinkOptions): (md: MarkdownRenderer) => void {
  const pages = sitePages(options);
  const anchorCache = new Map<string, Anchor[]>();
  const anchorsOf = (file: string) => {
    let found = anchorCache.get(file);
    if (found === undefined) {
      found = anchors(read(file));
      anchorCache.set(file, found);
    }
    return found;
  };

  /** Whether `page` shows `anchor` of `file`: in its own text or in a part of `file` it includes. */
  const shows = (page: Page, file: string, anchor: string) =>
    page.parts.some(
      (part) => part.source === file && anchorsOf(file).some((found) => found.anchor === anchor && inside(found.line, part))
    );

  /** Whether `page` has the anchor, in any part it shows. */
  const hasAnchor = (page: Page, anchor: string) =>
    page.parts.some((part) => anchorsOf(part.source).some((found) => found.anchor === anchor && inside(found.line, part)));

  /**
   * The page that shows `anchor` of `file`: the part with its line, or else
   * the part inside its section (a region often starts below its heading,
   * which the page then gives a heading of its own).
   */
  function pageWith(file: string, anchor: string): Page | undefined {
    const all = anchorsOf(file);
    const at = all.findIndex((found) => found.anchor === anchor);
    const found = all[at];
    if (found === undefined) return undefined;
    const showing = pages.filter((page) => page.parts.some((part) => part.source === file));
    const direct = showing.find((page) => page.parts.some((part) => part.source === file && inside(found.line, part)));
    if (direct !== undefined || found.level === 0) return direct;
    const next = all.slice(at + 1).find(({ level }) => level > 0 && level <= found.level);
    const end = next === undefined ? Number.POSITIVE_INFINITY : next.line;
    return showing.find((page) =>
      page.parts.some(({ source, lines }) => source === file && lines !== undefined && lines.first > found.line && lines.first < end)
    );
  }

  /** The address on the site of `target` (a file or folder, from the root) with `fragment`, or undefined when no page shows it. */
  function routeOf(target: string, fragment: string): string | undefined {
    const hash = fragment === "" ? "" : `#${fragment}`;
    const own = pages.find((page) => page.file === target || page.file === `${target}/index.md` || page.file === `${target}/README.md`);
    if (own !== undefined) return `${own.route}${hash}`;

    if (pages.some((page) => page.parts.some((part) => part.source === target))) {
      const page =
        (fragment === "" ? undefined : pageWith(target, fragment)) ??
        pages.find((candidate) => candidate.parts.some((part) => part.source === target && part.lines === undefined)) ??
        pages.find((candidate) => candidate.parts.some((part) => part.source === target));
      if (page === undefined) return undefined;
      return fragment === "" || hasAnchor(page, fragment) ? `${page.route}${hash}` : page.route;
    }

    if (isExampleFolder(target)) return `/${target}${hash}`;
    const file = /^(examples\/[^/]+\/[^/]+)\/([^/]+\.ts)$/.exec(target);
    if (file !== null && isExampleFolder(file[1] ?? "")) return exampleFileRoute(file[1]!.slice("examples/".length), file[2]!);
    return undefined;
  }

  /** Where a link leads on the site, or undefined to leave it as it is. */
  function rewrite(href: string, page: Page | undefined, base: string | undefined, included: string[]): string | undefined {
    if (/^[a-z][a-z\d+.-]*:|^\/\//i.test(href) || href.startsWith("/")) return undefined;
    const [path = "", ...rest] = href.split("#");
    const fragment = decodeURIComponent(rest.join("#"));

    if (path === "") {
      // An anchor of the part of a file that the page includes: GitHub
      // resolves it in that file, which may be shown on another page
      if (base === undefined || page === undefined) return undefined;
      for (const file of included.filter((candidate) => posix.dirname(candidate) === base)) {
        if (!anchorsOf(file).some(({ anchor }) => anchor === fragment)) continue;
        if (shows(page, file, fragment)) return undefined;
        const target = routeOf(file, fragment);
        return target === undefined || target.startsWith(`${page.route}#`) ? undefined : target;
      }
      return undefined;
    }

    const bases = [base, page === undefined ? undefined : posix.dirname(page.file)].filter((dir) => dir !== undefined);
    for (const dir of bases) {
      const target = posix.normalize(posix.join(dir, decodeURIComponent(path))).replace(/\/$/, "");
      if (target.startsWith("..") || !existsSync(join(ROOT, target))) continue;
      const route = routeOf(target, fragment);
      if (route !== undefined) return route;
      const kind = statSync(join(ROOT, target)).isDirectory() ? "tree" : "blob";
      return `${REPOSITORY}/${kind}/main/${target}${fragment === "" ? "" : `#${fragment}`}`;
    }
    return undefined;
  }

  return (md) => {
    // The folders of the files that the page is showing, innermost last: the
    // include plugin marks where each included Markdown file starts and ends
    const stacks = new WeakMap<object, string[]>();
    const marker = /<!-- @include-(?:start: (.*?)|end) -->/g;

    const htmlBlock = md.renderer.rules.html_block;
    md.renderer.rules.html_block = (tokens, idx, opts, env, self) => {
      const content = tokens[idx]?.content ?? "";
      for (const [, dir] of content.matchAll(marker)) {
        const stack = stacks.get(env) ?? [];
        stacks.set(env, stack);
        if (dir === undefined) stack.pop();
        else stack.push(fromRoot(dir));
      }
      return htmlBlock === undefined ? self.renderToken(tokens, idx, opts) : htmlBlock(tokens, idx, opts, env, self);
    };

    const linkOpen = md.renderer.rules.link_open;
    md.renderer.rules.link_open = (tokens, idx, opts, env, self) => {
      const token = tokens[idx];
      const href = token?.attrGet("href");
      // The anchor VitePress adds to each heading points to the heading itself
      if (token !== undefined && href !== null && href !== undefined && token.attrGet("class") !== "header-anchor") {
        const realPath: unknown = env.realPath ?? env.path;
        const file = typeof realPath === "string" ? fromRoot(realPath) : undefined;
        const page = pages.find((candidate) => candidate.file === file);
        const included: string[] = Array.isArray(env.includes) ? env.includes.map((path: string) => fromRoot(path)) : [];
        const target = rewrite(href, page, stacks.get(env)?.at(-1), included);
        if (target !== undefined) token.attrSet("href", target);
      }
      return linkOpen === undefined ? self.renderToken(tokens, idx, opts) : linkOpen(tokens, idx, opts, env, self);
    };
  };
}
