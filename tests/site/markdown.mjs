/**
 * Reads Markdown the way GitHub and the documentation site see it: the anchor
 * GitHub gives each heading, the regions a file marks with
 * `<!-- #region name -->` and the `<!--@include: path#region-->` lines with
 * which a page of the site shows a file of the repository.
 */

// GitHub makes its anchors with github-slugger, which keeps only letters,
// marks, numbers, connectors (such as _), spaces and hyphens
const NOT_IN_SLUG = /[^\p{L}\p{M}\p{N}\p{Pc} -]/gu;

// The characters a backslash escapes in Markdown
const ESCAPED = /\\([!-/:-@[-`{-~])/g;

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Text with its HTML character references (&amp;, &#39;, &#x2F;) decoded. */
export function decodeEntities(text) {
  return text.replace(/&(?:#(\d+)|#[xX]([\da-fA-F]+)|([a-zA-Z]+));/g, (entity, decimal, hex, name) => {
    if (decimal !== undefined) return String.fromCodePoint(Number(decimal));
    if (hex !== undefined) return String.fromCodePoint(Number.parseInt(hex, 16));
    return ENTITIES[name] ?? entity;
  });
}

/** The slug GitHub makes of the text of a heading, before it numbers repeats. */
export function githubSlug(text) {
  return text.toLowerCase().replace(NOT_IN_SLUG, "").replace(/ /g, "-");
}

/** The text a heading shows, from its Markdown: code, links and escapes as text, tags and emphasis left out. */
export function headingText(markdown) {
  const kept = [];
  // A code span or an escaped character is text as it is: it is set aside
  // first, so that nothing after this reads it as Markdown or HTML
  const keep = (text) => `\u0000${kept.push(text) - 1}\u0000`;
  return decodeEntities(
    markdown
      .replace(/(`+)(.+?)\1(?!`)/g, (_span, _ticks, code) => keep(code.replace(/^ (.*) $/, "$1")))
      .replace(ESCAPED, (_escape, character) => keep(character))
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/!?\[([^\]]*)\]\[[^\]]*\]/g, "$1")
      .replace(/<\/?[A-Za-z][^>]*>/g, "")
      .replace(/(^|[^\p{L}\p{N}_])(_{1,2})(?=\S)(.+?)(?<=\S)\2(?![\p{L}\p{N}_])/gu, "$1$3")
  )
    .replace(/\u0000(\d+)\u0000/g, (_mark, index) => kept[Number(index)])
    .trim();
}

/** The lines of a file outside its front matter and its fenced code blocks, as `{ line, text }`, `line` from 1. */
function prose(markdown) {
  const lines = markdown.split(/\r?\n/);
  let first = 0;
  if (lines[0] === "---") {
    const end = lines.indexOf("---", 1);
    if (end !== -1) first = end + 1;
  }
  const kept = [];
  let fence;
  for (let index = first; index < lines.length; index += 1) {
    const text = lines[index];
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(text);
    if (fence === undefined) {
      if (marker !== null) fence = marker[1];
      else kept.push({ line: index + 1, text });
    } else if (marker !== null && marker[1][0] === fence[0] && marker[1].length >= fence.length && marker[2].trim() === "") {
      fence = undefined;
    }
  }
  return kept;
}

/**
 * Each heading of a Markdown file, in order, with the anchor GitHub gives it:
 * its slug, numbered -1, -2 and so on when an earlier heading has the same.
 */
export function headings(markdown) {
  const counts = new Map();
  return prose(markdown).flatMap(({ line, text }) => {
    const atx = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/.exec(text);
    if (atx === null) return [];
    const shown = headingText(atx[2] ?? "");
    const slug = githubSlug(shown);
    let anchor = slug;
    while (counts.has(anchor)) {
      counts.set(slug, counts.get(slug) + 1);
      anchor = `${slug}-${counts.get(slug)}`;
    }
    counts.set(anchor, 0);
    return [{ line, level: atx[1].length, text: shown, anchor }];
  });
}

/** The anchors a file sets itself, with `<a id="…">` or `<a name="…">`, as `{ line, anchor }`. */
export function explicitAnchors(markdown) {
  return prose(markdown).flatMap(({ line, text }) =>
    [...text.matchAll(/<a\s[^>]*\b(?:id|name)="([^"]+)"/g)].map((match) => ({ line, anchor: match[1] }))
  );
}

/** Every anchor GitHub gives a Markdown file, from its headings and from its own `<a id>`. */
export function githubAnchors(markdown) {
  return new Set([...headings(markdown), ...explicitAnchors(markdown)].map(({ anchor }) => anchor).filter(Boolean));
}

/**
 * The lines of region `name` of a file, between `<!-- #region name -->` and
 * `<!-- #endregion name -->` (the markers left out), as `{ first, last }`
 * counted from 1; undefined when the file has no such region.
 */
export function region(markdown, name) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => new RegExp(`^\\s*<!--\\s*#region\\s+${name}\\s*-->\\s*$`).test(line));
  if (start === -1) return undefined;
  const end = lines.findIndex(
    (line, index) => index > start && new RegExp(`^\\s*<!--\\s*#endregion(?:\\s+${name})?\\s*-->\\s*$`).test(line)
  );
  return { first: start + 2, last: end === -1 ? lines.length : end };
}

/** The `<!--@include: path#region-->` lines of a page, as `{ line, path, region }`; `region` is undefined for a whole file. */
export function includes(markdown) {
  return prose(markdown).flatMap(({ line, text }) => {
    const match = /^\s*<!--\s*@include:\s*([^#{\s]+)(?:#([\w-]+))?(?:\{[^}]*\})?\s*-->\s*$/.exec(text);
    return match === null ? [] : [{ line, path: match[1], region: match[2] }];
  });
}
