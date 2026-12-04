/**
 * The documentation site, built with `npm run docs:build` into
 * docs/.vitepress/dist and served by GitHub Pages under /TSSuper/. It shows
 * the repository's own files: the pages of docs/ include the README,
 * FUNCTIONS.md, CHANGELOG.md and docs/versioning.md by region, docs/api is
 * the reference TypeDoc writes, and the example pages are made from
 * examples/ (see examples.mts). The navigation is in nav.mts.
 *
 * The headings get the anchors GitHub gives them, and the relative links of
 * the included files lead to the pages that show what they point to (see
 * links.mts), so a link works the same on GitHub and on the site.
 */
import { defineConfig } from "vitepress";
import { exampleSidebar } from "./examples.mts";
import { linkPlugin } from "./links.mts";
import { githubSlug } from "./markdown.mts";
import { EXAMPLES, nav, sidebar } from "./nav.mts";

// docs/versioning.md stays where it is, because published READMEs link to it,
// and the site shows it at /guide/versioning, by include
const srcExclude = ["versioning.md"];

// TypeDoc names the index of the reference README.md
const rewrites = { "api/README.md": "api/index.md" };

export default defineConfig({
  title: "TSSuper",
  description: "Zero-dependency TypeScript utilities",
  base: "/TSSuper/",
  cleanUrls: true,
  srcExclude,
  rewrites,
  // A link to a page that doesn't exist fails the build
  ignoreDeadLinks: false,
  markdown: {
    anchor: { slugify: githubSlug },
    config: linkPlugin({ exclude: srcExclude, rewrites }),
  },
  themeConfig: {
    nav,
    sidebar: sidebar.map((group) =>
      group.text === EXAMPLES ? { ...group, items: [...(group.items ?? []), ...exampleSidebar()] } : group
    ),
    search: { provider: "local" },
  },
});
