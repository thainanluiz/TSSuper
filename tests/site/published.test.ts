/**
 * No link of a published version may break. The README.md of each release
 * goes in its npm package, and its CHANGELOG.md stays on GitHub at its tag;
 * both link to files in docs/ on the main branch, some to an anchor. So each
 * of those paths stays where it is, and each anchor stays on its file, as
 * GitHub makes the anchors: the documentation site shows these files, but
 * may not move or rename them.
 *
 * A new release whose README.md or CHANGELOG.md links to a new path or anchor
 * in docs/ adds it here; the last test fails until it does.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { githubAnchors } from "./markdown.mjs";

const root = join(__dirname, "../..");

// Every path in docs/ that the README.md and the CHANGELOG.md of v0.1.0 to
// v0.3.3 link to, with its anchor when the link has one. Not here: the
// anchors of math.sum, mean and median, which 0.3.0 removed; the CHANGELOG
// now links to them at the v0.2.1 tag, where they stay.
const PUBLISHED = [
  "docs/api",
  "docs/api/async.md",
  "docs/api/async.md#debounce",
  "docs/api/async.md#maplimit",
  "docs/api/async.md#retry",
  "docs/api/async.md#throttle",
  "docs/api/async.md#timeout",
  "docs/api/delay.md",
  "docs/api/delay.md#stopping-early-cancel-and-signal",
  "docs/api/is.md",
  "docs/api/math.md",
  "docs/api/math.md#clamp",
  "docs/api/math.md#meanbinary",
  "docs/api/math.md#meandecimal",
  "docs/api/math.md#medianbinary",
  "docs/api/math.md#mediandecimal",
  "docs/api/math.md#randomfloat",
  "docs/api/math.md#round",
  "docs/api/math.md#securerandomint",
  "docs/api/math.md#sumbinary",
  "docs/api/math.md#sumdecimal",
  "docs/migration/0.1.0.md",
  "docs/versioning.md",
  "docs/versioning.md#deprecation",
  "docs/versioning.md#supported-runtimes",
];

// A link to docs/ on main, as the README.md uses (GitHub's address, which npm
// shows as it is) or relative to the root
const DOCS_LINK = /(?:https:\/\/github\.com\/thainanluiz\/TSSuper\/(?:blob|tree)\/main\/|\]\()(docs\/[^)\s"'>]*)/g;

const split = (link: string) => {
  const [path = "", anchor] = link.split("#");
  return { path, anchor };
};

describe("docs/ paths that published versions link to", () => {
  test("should keep every path", () => {
    const missing = PUBLISHED.map(split)
      .map(({ path }) => path)
      .filter((path) => !existsSync(join(root, path)));
    expect(missing).toEqual([]);
  });

  test("should keep every anchor on a heading of its file, as GitHub makes it", () => {
    const missing = PUBLISHED.map(split).flatMap(({ path, anchor }) => {
      if (anchor === undefined || !existsSync(join(root, path)) || statSync(join(root, path)).isDirectory()) return [];
      return githubAnchors(readFileSync(join(root, path), "utf8")).has(anchor) ? [] : [`${path}#${anchor}`];
    });
    expect(missing).toEqual([]);
  });

  test("should list every link to docs/ of the current README.md and CHANGELOG.md, which the next release publishes", () => {
    const linked = ["README.md", "CHANGELOG.md"].flatMap((file) =>
      [...readFileSync(join(root, file), "utf8").matchAll(DOCS_LINK)].map((match) => match[1] ?? "")
    );
    expect(linked.length).toBeGreaterThan(0);
    expect([...new Set(linked)].filter((link) => !PUBLISHED.includes(link))).toEqual([]);
  });
});
