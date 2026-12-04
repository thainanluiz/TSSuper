/**
 * Reads the HTML of the built site: the ids a page has, the links and files
 * it points to and the text it shows, and where a link leads, with the site
 * served under a base path (/TSSuper/) as GitHub Pages serves it.
 */
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { decodeEntities } from "./markdown.mjs";

// Resolves the links of a page against this origin, which no link names
const ORIGIN = "https://site.invalid";

/** The ids of the elements of a page, and the names of its `<a name>`: the anchors a link can take. */
export function idsIn(html) {
  return new Set(
    [...html.matchAll(/<[a-zA-Z][^>]*?\sid="([^"]*)"|<a\s[^>]*?\bname="([^"]*)"/g)].map((match) =>
      decodeEntities(match[1] ?? match[2])
    )
  );
}

/**
 * The links of a page (`<a href>`) and the files it loads (`<link href>`,
 * `<script src>`, `<img src>`, `<source src>`), as `{ tag, url }`.
 */
export function linksIn(html) {
  return [...html.matchAll(/<(a|link|script|img|source)\s[^>]*?\b(href|src)="([^"]*)"/g)].map((match) => ({
    tag: match[1],
    url: decodeEntities(match[3]),
  }));
}

/** The text a page shows, without its tags, scripts and styles, with every run of whitespace as one space. */
export function textOf(html) {
  return decodeEntities(
    html
      .replace(/<script\b[\s\S]*?<\/script>/g, " ")
      .replace(/<style\b[\s\S]*?<\/style>/g, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

/** The text a page shows outside its code blocks (`<pre>`), as textOf gives it. */
export function proseOf(html) {
  return textOf(html.replace(/<pre\b[\s\S]*?<\/pre>/g, " "));
}

/** The address a page is served at: `guide/index.html` at `/TSSuper/guide/`, `guide/getting-started.html` at `/TSSuper/guide/getting-started`. */
export function pageUrl(file, base) {
  const path = file.replace(/\\/g, "/");
  if (path === "index.html") return base;
  if (path.endsWith("/index.html")) return `${base}${path.slice(0, -"index.html".length)}`;
  return `${base}${path.replace(/\.html$/, "")}`;
}

/**
 * Where a link of the page at `from` (an address under `base`) leads:
 * - `{ kind: "external" }` for another site, an email address or the like;
 * - `{ kind: "problem", problem }` for a link that leaves the base path;
 * - `{ kind: "internal", path, fragment }` otherwise, `path` from the base
 *   (empty for the home page) and `fragment` without its # ("" for none).
 */
export function resolve(url, from, base) {
  let target;
  try {
    target = new URL(url, `${ORIGIN}${from}`);
  } catch {
    return { kind: "problem", problem: "is not a valid address" };
  }
  if (target.origin !== ORIGIN) return { kind: "external" };
  if (!target.pathname.startsWith(base)) {
    return { kind: "problem", problem: `leaves the base path ${base}: it would be a 404 on GitHub Pages` };
  }
  return {
    kind: "internal",
    path: decodeURIComponent(target.pathname.slice(base.length)),
    fragment: decodeURIComponent(target.hash.slice(1)),
  };
}

/**
 * The file under `dist` that GitHub Pages serves for `path` (an address from
 * the base): the file itself, or `<path>.html` or `<path>/index.html`, as
 * GitHub Pages looks for them; undefined when there is none.
 */
export function servedFile(dist, path) {
  const isFile = (file) => existsSync(join(dist, file)) && statSync(join(dist, file)).isFile();
  const candidates =
    path === "" || path.endsWith("/") ? [`${path}index.html`] : [path, `${path}.html`, `${path}/index.html`];
  return candidates.find(isFile);
}
