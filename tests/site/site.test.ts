/**
 * Tests the checker of the documentation site (site.mjs, html.mjs and
 * markdown.mjs) without building the site: on small sites written here, so
 * that it is known to find each kind of problem and to pass a good site, and
 * on the data it reads from this repository. tests/site/check.mjs runs it on
 * the real site, after npm run docs:build.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { idsIn, linksIn, pageUrl, proseOf, resolve, servedFile, textOf } from "./html.mjs";
import { decodeEntities, githubAnchors, headingText, headings, includes, region } from "./markdown.mjs";
import {
  BASE,
  PAGES,
  SITE_URL,
  anchorsOf,
  apiModules,
  checkSite,
  exampleDescriptions,
  exampleFiles,
  exampleFolders,
  expectedPages,
  pageOf,
  shownParts,
} from "./site.mjs";

const repository = join(__dirname, "../..");

/** Writes each file of `files` under `dir`, creating its folders. */
function write(dir: string, files: Record<string, string>) {
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text);
  }
}

describe("anchors as GitHub gives them", () => {
  // Each anchor below is the one GitHub gives the heading (checked on
  // github.com, on the files of the repository and on headings written to try it)
  test.each([
    ["Stopping early: `cancel()` and `signal`", "stopping-early-cancel-and-signal"],
    ["`math.randomInt` only accepts safe integers", "mathrandomint-only-accepts-safe-integers"],
    ["Errors are `TypeError` or `RangeError`", "errors-are-typeerror-or-rangeerror"],
    ["~~formatNumber()~~", "formatnumber"],
    ["[0.3.3] - 2026-12-03", "033---2026-12-03"],
    ["[`math/randomInt/`](math/randomInt/)", "mathrandomint"],
    ["@thainanluiz/tssuper", "thainanluiztssuper"],
    ["mapLimit\\<T\\>()", "maplimitt"],
    ["A \\_literal\\_ underscore", "a-_literal_-underscore"],
    ["An _emphasis_ and snake_case", "an-emphasis-and-snake_case"],
    ["Path \\`not code\\`", "path-not-code"],
    ["Fast &amp; safe", "fast--safe"],
    ["A **bold** word", "a-bold-word"],
    ["Uses <code>x</code> tag", "uses-x-tag"],
    ["Ação rápida", "ação-rápida"],
    ["C# and F#", "c-and-f"],
    ["Ends with hashes ##", "ends-with-hashes"],
  ])("should give the heading %s the anchor %s", (heading, anchor) => {
    expect(headings(`## ${heading}`).map((found) => found.anchor)).toEqual([anchor]);
  });

  test("should number a repeated heading -1, -2, as GitHub does", () => {
    const markdown = ["## Throws", "", "## Throws", "", "## Throws-1", "", "## Throws"].join("\n");
    expect(headings(markdown).map(({ anchor }) => anchor)).toEqual(["throws", "throws-1", "throws-1-1", "throws-2"]);
  });

  test("should read headings outside front matter and code blocks only, with their lines and levels", () => {
    const markdown = ["---", "title: x", "---", "", "# One", "", "```ts", "# not a heading", "```", "", "~~~", "## nor this", "~~~", "### Two ###"].join("\n");
    expect(headings(markdown)).toEqual([
      { line: 5, level: 1, text: "One", anchor: "one" },
      { line: 14, level: 3, text: "Two", anchor: "two" },
    ]);
  });

  test("should count the anchors a file sets with <a id> or <a name>", () => {
    const markdown = ['# Title', '', '<a id="mean"></a>', '', 'Text <a name="old-name"></a>', '', "```html", '<a id="in-code"></a>', "```"].join("\n");
    expect(githubAnchors(markdown)).toEqual(new Set(["title", "mean", "old-name"]));
  });

  test("should show code, links and escapes as text, and leave tags out", () => {
    expect(headingText("`a.b` [c](d) \\<e\\> <span>f</span> &lt;g&gt;")).toBe("a.b c <e> f <g>");
    expect(decodeEntities("&amp;&#39;&#x2F;&nbsp;&unknown;")).toBe("&'/ &unknown;");
  });

  test("should find a region and the include lines of a page", () => {
    const markdown = ["# A", "<!-- #region part -->", "## B", "text", "<!-- #endregion part -->", "## C"].join("\n");
    expect(region(markdown, "part")).toEqual({ first: 3, last: 4 });
    expect(region(markdown, "none")).toBeUndefined();
    expect(anchorsOf(markdown, "part")).toEqual([{ line: 3, level: 2, text: "B", anchor: "b" }]);
    expect(anchorsOf(markdown, "none")).toBeUndefined();

    const page = ["# Guide", "<!--@include: ../../FUNCTIONS.md#sections-->", "<!--@include: ../x.md-->", "<!--@include: ./y.md{3,5}-->"].join("\n");
    expect(includes(page)).toEqual([
      { line: 2, path: "../../FUNCTIONS.md", region: "sections" },
      { line: 3, path: "../x.md", region: undefined },
      { line: 4, path: "./y.md", region: undefined },
    ]);
  });
});

describe("HTML of the site", () => {
  test("should find the ids, links and text of a page", () => {
    const html = [
      '<link rel="stylesheet" href="/TSSuper/assets/a.css"><script type="module" src="/TSSuper/assets/b.js"></script>',
      '<meta name="description" content="A library"><meta name="viewport" content="width=device-width">',
      '<h2 id="math-clamp" tabindex="-1">clamp <a class="header-anchor" href="#math-clamp" aria-label="Permalink">#</a></h2>',
      '<a name="old"></a><img src="/TSSuper/logo.svg" alt=""><p>Fast &amp; <code>safe</code></p>',
      '<pre><code><span>clamp</span><span>({ value: 1 })</span></code></pre>',
      "<style>p { color: red }</style>",
    ].join("\n");
    expect(idsIn(html)).toEqual(new Set(["math-clamp", "old"]));
    expect(linksIn(html)).toEqual([
      { tag: "link", url: "/TSSuper/assets/a.css" },
      { tag: "script", url: "/TSSuper/assets/b.js" },
      { tag: "a", url: "#math-clamp" },
      { tag: "img", url: "/TSSuper/logo.svg" },
    ]);
    expect(textOf(html)).toBe("clamp # Fast & safe clamp ({ value: 1 })");
    expect(proseOf(html)).toBe("clamp # Fast & safe");
  });

  test("should give the address GitHub Pages serves each page at", () => {
    expect(pageUrl("index.html", BASE)).toBe("/TSSuper/");
    expect(pageUrl("guide/index.html", BASE)).toBe("/TSSuper/guide/");
    expect(pageUrl("guide/getting-started.html", BASE)).toBe("/TSSuper/guide/getting-started");
    expect(pageUrl("migration\\0.1.0.html", BASE)).toBe("/TSSuper/migration/0.1.0");
  });

  test("should tell where a link leads, from the page it is on", () => {
    const from = "/TSSuper/guide/getting-started";
    expect(resolve("/TSSuper/api/math#clamp", from, BASE)).toEqual({ kind: "internal", path: "api/math", fragment: "clamp" });
    expect(resolve("./runtime-support", from, BASE)).toEqual({ kind: "internal", path: "guide/runtime-support", fragment: "" });
    expect(resolve("#install", from, BASE)).toEqual({ kind: "internal", path: "guide/getting-started", fragment: "install" });
    expect(resolve("../api/#a%C3%A7%C3%A3o", from, BASE)).toEqual({ kind: "internal", path: "api/", fragment: "ação" });
    expect(resolve("/guide/", from, BASE)).toEqual({
      kind: "problem",
      problem: "leaves the base path /TSSuper/: it would be a 404 on GitHub Pages",
    });
    expect(resolve("../../../CHANGELOG", from, BASE).kind).toBe("problem");
    expect(resolve("https://github.com/thainanluiz/TSSuper", from, BASE)).toEqual({ kind: "external" });
    expect(resolve("mailto:someone@example.com", from, BASE)).toEqual({ kind: "external" });
  });

  describe("on disk", () => {
    let dist: string;
    beforeEach(() => {
      dist = mkdtempSync(join(tmpdir(), "tssuper-site-"));
      write(dist, { "index.html": "", "guide/index.html": "", "api/math.html": "", "assets/a.css": "" });
    });
    afterEach(() => rmSync(dist, { recursive: true, force: true }));

    test("should find the file GitHub Pages serves for an address", () => {
      expect(servedFile(dist, "")).toBe("index.html");
      expect(servedFile(dist, "guide/")).toBe("guide/index.html");
      expect(servedFile(dist, "guide")).toBe("guide/index.html");
      expect(servedFile(dist, "api/math")).toBe("api/math.html");
      expect(servedFile(dist, "api/math.html")).toBe("api/math.html");
      expect(servedFile(dist, "assets/a.css")).toBe("assets/a.css");
      expect(servedFile(dist, "api/")).toBeUndefined();
      expect(servedFile(dist, "assets")).toBeUndefined();
    });
  });
});

describe("the checks of the site", () => {
  let root: string;
  let dist: string;

  const page = (body: string) =>
    `<!DOCTYPE html><html><head><link rel="stylesheet" href="/TSSuper/assets/style.css"><script type="module" src="/TSSuper/assets/app.js"></script></head><body><a href="/TSSuper/">Home</a>${body}</body></html>`;

  // A repository with one module, one folder of examples, a page that shows a
  // region of FUNCTIONS.md, and a link to the site in its README
  const REPOSITORY = {
    "src/math/docs.ts": "export {};\n",
    "examples/README.md": [
      "# Examples",
      "",
      "## `math`",
      "",
      "### [`math/clamp/`](math/clamp/)",
      "",
      "| Example | What it shows |",
      "| --- | --- |",
      "| [`01-basic.ts`](math/clamp/01-basic.ts) | Keep a volume between 0 and 100 |",
      "| [`02-one-bound.ts`](math/clamp/02-one-bound.ts) | Only a floor, with `min` |",
      "",
    ].join("\n"),
    "examples/math/clamp/01-basic.ts": "// Keep a volume between 0 and 100\nconsole.log(clamp({ value: 120, min: 0, max: 100 })); // => 100\n",
    "examples/math/clamp/02-one-bound.ts": "console.log(clamp({ value: -5, min: 0 })); // => 0\n",
    "examples/math/clamp.ts": "// The examples of clamp are in clamp/\n",
    "FUNCTIONS.md": ["# Functions", "", "<!-- #region sections -->", "## `math.clamp`", "", "## Throws", "", "## Throws", "<!-- #endregion sections -->", ""].join("\n"),
    "docs/guide/index.md": "# Guide\n\n<!--@include: ../../FUNCTIONS.md#sections-->\n",
    "README.md": `Read the guide: ${SITE_URL}guide/#mathclamp\n`,
  };

  const CLAMP_PAGE = page(
    [
      "<h1 id=\"math-clamp\">math.clamp</h1>",
      "<h2 id=\"_01-basic-ts\">01-basic.ts</h2><p>Keep a volume between 0 and 100</p>",
      '<pre class="shiki"><code><span class="line"><span>// Keep a volume between 0 and 100</span></span>',
      '<span class="line"><span>console.</span><span>log</span><span>(clamp({ value: </span><span>120</span><span>, min: </span><span>0</span><span>, max: </span><span>100</span><span> })); </span><span>// =&gt; 100</span></span></code></pre>',
      "<h2 id=\"_02-one-bound-ts\">02-one-bound.ts</h2><p>Only a floor, with <code>min</code></p>",
      '<pre class="shiki"><code><span class="line"><span>console.log(clamp({ value: </span><span>-</span><span>5</span><span>, min: </span><span>0</span><span> })); </span><span>// =&gt; 0</span></span></code></pre>',
    ].join("")
  );

  // The site of that repository, with no problem
  const SITE = {
    "assets/style.css": "",
    "assets/app.js": "",
    "index.html": page('<a href="/TSSuper/guide/">Guide</a>'),
    "guide/index.html": page(
      '<h1 id="guide">Guide</h1><h2 id="mathclamp">math.clamp</h2><h2 id="throws">Throws</h2><h2 id="throws-1">Throws</h2><a href="#mathclamp">clamp</a> <a href="/TSSuper/api/math#clamp">reference</a> <a href="https://github.com/thainanluiz/TSSuper">GitHub</a>'
    ),
    "guide/getting-started.html": page("<h1>Getting started</h1>"),
    "guide/runtime-support.html": page("<h1>Runtime support</h1>"),
    "guide/versioning.html": page("<h1>Versioning</h1>"),
    "migration/index.html": page("<h1>Migration</h1>"),
    "migration/0.1.0.html": page("<h1>0.1.0</h1>"),
    "api/index.html": page("<h1>API</h1>"),
    "api/math.html": page('<h1>math</h1><h3 id="clamp">clamp()</h3>'),
    "examples/index.html": page('<h1 id="examples">Examples</h1><h2 id="math">math</h2><h3 id="mathclamp">math/clamp/</h3>'),
    "examples/math/clamp.html": CLAMP_PAGE,
    "changelog.html": page("<h1>Changelog</h1>"),
    "404.html": page("<h1>Not found</h1>"),
  };

  const NONE = { build: [], pages: [], links: [], anchors: [], examples: [], repository: [] };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "tssuper-repository-"));
    dist = join(root, "docs/.vitepress/dist");
    write(root, REPOSITORY);
    write(dist, SITE);
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  test("should find no problem in a good site", () => {
    expect(expectedPages(root)).toEqual([...PAGES, "api/math", "examples/math/clamp"]);
    expect(checkSite({ root, dist })).toEqual(NONE);
  });

  test("should ask for the build when the site is not there", () => {
    rmSync(dist, { recursive: true });
    expect(checkSite({ root, dist }).build).toEqual([
      `${dist.replace(/\\/g, "/")} does not exist: build the site first, with npm run docs:build`,
    ]);
  });

  test("should report a missing page of the site map, of a module or of a folder of examples", () => {
    rmSync(join(dist, "guide/versioning.html"));
    rmSync(join(dist, "api/math.html"));
    rmSync(join(dist, "examples/math/clamp.html"));
    const problems = checkSite({ root, dist });
    expect(problems.pages).toEqual([
      "/TSSuper/guide/versioning is missing: no file serves it",
      "/TSSuper/api/math is missing: no file serves it",
      "/TSSuper/examples/math/clamp is missing: no file serves it",
    ]);
    expect(problems.links).toEqual([
      "guide/index.html: <a> /TSSuper/api/math#clamp leads to nothing: GitHub Pages serves no file at /TSSuper/api/math",
    ]);
  });

  test("should report a link to no page, to no anchor or out of the base path, and a missing file, once per page", () => {
    write(dist, {
      "guide/runtime-support.html": page(
        [
          '<a href="/TSSuper/api/math#nope">a</a>',
          '<a href="/TSSuper/api/math#nope">the same link again</a>',
          '<a href="/guide/">b</a>',
          '<a href="./missing">c</a>',
          '<img src="/TSSuper/assets/missing.png">',
          '<a href="https://example.com/x">another site</a>',
          '<a href="mailto:someone@example.com">mail</a>',
          '<a href="#">top</a>',
        ].join("")
      ),
    });
    expect(checkSite({ root, dist }).links).toEqual([
      'guide/runtime-support.html: <a> /TSSuper/api/math#nope leads to no anchor: api/math.html has no id "nope"',
      "guide/runtime-support.html: <a> /guide/ leaves the base path /TSSuper/: it would be a 404 on GitHub Pages",
      "guide/runtime-support.html: <a> ./missing leads to nothing: GitHub Pages serves no file at /TSSuper/guide/missing",
      "guide/runtime-support.html: <img> /TSSuper/assets/missing.png leads to nothing: GitHub Pages serves no file at /TSSuper/assets/missing.png",
    ]);
  });

  test("should report a page that lacks an anchor GitHub gives the part of a file it shows", () => {
    write(dist, {
      "guide/index.html": readFileSync(join(dist, "guide/index.html"), "utf8").replace(' id="throws-1"', ' id="throws-2"'),
      "examples/index.html": page('<h1 id="examples">Examples</h1><h2 id="math">math</h2><h3 id="math-clamp">math/clamp/</h3>'),
    });
    expect(checkSite({ root, dist }).anchors).toEqual([
      "guide/index.html lacks #throws-1: it shows FUNCTIONS.md, region sections, and GitHub gives that anchor to FUNCTIONS.md:8 (Throws)",
      "examples/index.html lacks #mathclamp: it shows examples/README.md, and GitHub gives that anchor to examples/README.md:5 (math/clamp/)",
    ]);
  });

  test("should report an include of a file or a region that is not there", () => {
    write(root, { "docs/guide/index.md": "# Guide\n\n<!--@include: ../../FUNCTIONS.md#usage-->\n<!--@include: ../../GONE.md-->\n" });
    expect(checkSite({ root, dist }).anchors).toEqual([
      "guide/index.html shows FUNCTIONS.md, region usage, which FUNCTIONS.md does not mark",
      "guide/index.html shows GONE.md, which does not exist",
    ]);
  });

  test("should report an example page without a description or a code, or with its codes out of order", () => {
    write(root, { "examples/math/clamp/03-handle-invalid-input.ts": "console.log(clamp({ value: Number.NaN }));\n" });
    const [first, second] = CLAMP_PAGE.split('<h2 id="_02-one-bound-ts">');
    write(dist, {
      "examples/math/clamp.html": `${first}`
        .replace("<p>Keep a volume between 0 and 100</p>", "<p>A description of something else</p>")
        .replace('<h2 id="_01-basic-ts">', `<h2 id="_02-one-bound-ts">${second}<h2 id="_01-basic-ts">`),
    });
    expect(checkSite({ root, dist }).examples).toEqual([
      'examples/math/clamp.html does not show the description of math/clamp/01-basic.ts: "Keep a volume between 0 and 100"',
      "examples/math/clamp.html shows the code of math/clamp/02-one-bound.ts out of order",
      "examples/README.md has no description of math/clamp/03-handle-invalid-input.ts",
      "examples/math/clamp.html does not show the code of math/clamp/03-handle-invalid-input.ts",
    ]);
  });

  test("should report a link to the site from the repository that leads to no page or anchor", () => {
    write(root, {
      "README.md": `Read the guide: ${SITE_URL}guide/#mathclamp\n`,
      "src/math/clamp.ts": `/** @see ${SITE_URL}api/math#nope */\nexport {};\n`,
      "package.json": JSON.stringify({ homepage: `${SITE_URL}home` }),
    });
    expect(checkSite({ root, dist }).repository).toEqual([
      `package.json:1 links to ${SITE_URL}home, which leads to nothing: GitHub Pages serves no file at /TSSuper/home`,
      `src/math/clamp.ts:1 links to ${SITE_URL}api/math#nope, which leads to no anchor: api/math.html has no id "nope"`,
    ]);
  });
});

describe("what the site must have, in this repository", () => {
  test("should expect a reference page per module and a page per folder of examples", () => {
    expect(apiModules(repository)).toEqual(["async", "delay", "is", "math"]);
    const folders = exampleFolders(repository);
    expect(folders).toContain("math/randomInt");
    expect(folders).toContain("is/assert");
    expect(expectedPages(repository)).toEqual([
      ...PAGES,
      "api/async",
      "api/delay",
      "api/is",
      "api/math",
      ...folders.map((folder) => `examples/${folder}`),
    ]);
  });

  test("should have a description in examples/README.md for each file of examples", () => {
    const descriptions = exampleDescriptions(repository);
    const files = exampleFolders(repository).flatMap((folder) => exampleFiles(repository, folder));
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((file) => !descriptions.has(file))).toEqual([]);
  });

  test("should find every file and region that a page of docs/ includes", () => {
    const missing = shownParts(repository).flatMap(({ page, source, region: name }) => {
      if (!existsSync(join(repository, source))) return [`${page}: ${source} does not exist`];
      return anchorsOf(readFileSync(join(repository, source), "utf8"), name) === undefined ? [`${page}: ${source} has no region ${name}`] : [];
    });
    expect(missing).toEqual([]);
  });

  test("should map each Markdown file of docs/ to its page", () => {
    expect(pageOf("docs/index.md")).toBe("");
    expect(pageOf("docs/guide/index.md")).toBe("guide/");
    expect(pageOf("docs/guide/getting-started.md")).toBe("guide/getting-started");
    expect(pageOf("docs/api/README.md")).toBe("api/");
    expect(pageOf("docs/migration/0.1.0.md")).toBe("migration/0.1.0");
  });
});
