/**
 * Reads the Markdown files of the repository the way GitHub shows them: the
 * anchor GitHub gives each heading, the regions a file marks with
 * `<!-- #region name -->` and the `<!--@include: path#region-->` lines with
 * which a page of the site shows a file. The site gives its headings the same
 * anchors (see config.mts), so a link works on GitHub and on the site.
 */

// GitHub makes its anchors with github-slugger, which keeps only letters,
// marks, numbers, connectors (such as _), spaces and hyphens
const NOT_IN_SLUG = /[^\p{L}\p{M}\p{N}\p{Pc} -]/gu;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** The anchor GitHub makes of the text of a heading, before it numbers repeats. */
export function githubSlug(text: string): string {
  return text.trim().toLowerCase().replace(NOT_IN_SLUG, "").replace(/ /g, "-");
}

/** The text a heading shows, from its Markdown: code, links and escapes as text, tags and emphasis left out. */
function headingText(markdown: string): string {
  const kept: string[] = [];
  // Code spans and escaped characters are text as they are: set aside first,
  // so that nothing after this reads them as Markdown or HTML
  const keep = (text: string): string => `\u0000${kept.push(text) - 1}\u0000`;
  return markdown
    .replace(/(`+)(.+?)\1(?!`)/g, (_span, _ticks, code: string) => keep(code.replace(/^ (.*) $/, "$1")))
    .replace(/\\([!-/:-@[-`{-~])/g, (_escape, character: string) => keep(character))
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<\/?[A-Za-z][^>]*>/g, "")
    .replace(/(^|[^\p{L}\p{N}_])(\*{1,2}|_{1,2})(?=\S)(.+?)(?<=\S)\2(?![\p{L}\p{N}_])/gu, "$1$3")
    .replace(/&(?:#(\d+)|#[xX]([\da-fA-F]+)|([a-zA-Z]+));/g, (entity, decimal?: string, hex?: string, name?: string) =>
      decimal !== undefined
        ? String.fromCodePoint(Number(decimal))
        : hex !== undefined
          ? String.fromCodePoint(Number.parseInt(hex, 16))
          : (ENTITIES[name ?? ""] ?? entity)
    )
    .replace(/\u0000(\d+)\u0000/g, (_mark, index: string) => kept[Number(index)] ?? "");
}

export interface Anchor {
  /** The line of the heading or of the `<a id>`, from 1. */
  line: number;
  /** The anchor; a heading's is numbered as GitHub numbers repeats in the whole file. */
  anchor: string;
  /** The level of the heading, 1 to 6; 0 for an `<a id>`, which starts no section. */
  level: number;
}

/**
 * The anchors GitHub gives a file: its headings and its own `<a id>` and
 * `<a name>`, outside its front matter and its fenced code blocks, in order.
 */
export function anchors(markdown: string): Anchor[] {
  const lines = markdown.split(/\r?\n/);
  const found: Anchor[] = [];
  const seen = new Map<string, number>();
  let fence: string | undefined;
  let start = 0;
  if (lines[0] === "---") {
    const end = lines.indexOf("---", 1);
    if (end !== -1) start = end + 1;
  }
  for (let index = start; index < lines.length; index++) {
    const text = lines[index] ?? "";
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(text)?.[1];
    if (fence !== undefined) {
      if (marker !== undefined && marker[0] === fence[0] && marker.length >= fence.length) fence = undefined;
      continue;
    }
    if (marker !== undefined) {
      fence = marker;
      continue;
    }
    for (const match of text.matchAll(/<a\s[^>]*?\b(?:id|name)="([^"]+)"/g)) {
      found.push({ line: index + 1, anchor: match[1] ?? "", level: 0 });
    }
    const heading = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(text);
    if (heading === null) continue;
    const slug = githubSlug(headingText(heading[2] ?? ""));
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    found.push({ line: index + 1, anchor: count === 0 ? slug : `${slug}-${count}`, level: heading[1]?.length ?? 1 });
  }
  return found;
}

/** The lines inside a region of a file, `first` to `last` from 1, without its markers; undefined when it is not there. */
export function region(markdown: string, name: string): { first: number; last: number } | undefined {
  const lines = markdown.split(/\r?\n/);
  const marker = (kind: string) => new RegExp(`^\\s*<!--\\s*#${kind}\\s+${name}\\s*-->\\s*$`);
  const open = lines.findIndex((text) => marker("region").test(text));
  if (open === -1) return undefined;
  const close = lines.findIndex((text, index) => index > open && marker("endregion").test(text));
  return close === -1 ? undefined : { first: open + 2, last: close };
}

/** The `<!--@include: path#region-->` lines of a page, as `{ path, region }`. */
export function includes(markdown: string): { path: string; region: string | undefined }[] {
  return [...markdown.matchAll(/<!--\s*@include:\s*([^\s#]+?)(?:#([\w-]+))?\s*-->/g)].map((match) => ({
    path: match[1] ?? "",
    region: match[2],
  }));
}
