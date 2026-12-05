/**
 * The navigation of the documentation site: the bar at the top (`nav`) and
 * the sidebar (`sidebar`), which config.mts gives to the theme.
 *
 * Most pages hold no text of their own: they include the files that GitHub
 * and npm show, whole or by region, so each text is written once.
 *
 * | Route                    | File in docs/            | Content                                      |
 * | ------------------------ | ------------------------ | -------------------------------------------- |
 * | /                        | index.md                 | README.md, regions intro and highlights      |
 * | /guide/getting-started   | guide/getting-started.md | README.md, region getting-started            |
 * | /guide/                  | guide/index.md           | FUNCTIONS.md, regions intro and sections     |
 * | /guide/runtime-support   | guide/runtime-support.md | README.md, region runtime-support            |
 * | /guide/versioning        | guide/versioning.md      | docs/versioning.md, whole                    |
 * | /migration/              | migration/index.md       | README.md, region upgrading                  |
 * | /migration/0.1.0         | migration/0.1.0.md       | itself                                       |
 * | /api/ and /api/<module>  | api/                     | generated from src/ by npm run docs          |
 * | /examples/...            | (generated)              | examples/README.md and examples/<module>/... |
 * | /changelog               | changelog.md             | CHANGELOG.md, whole                          |
 */
import type { DefaultTheme } from "vitepress";
import packageJson from "../../package.json" with { type: "json" };

/** The text of the sidebar group that holds the example pages. */
export const EXAMPLES = "Examples";

export const nav: DefaultTheme.NavItem[] = [
  { text: "Guide", link: "/guide/getting-started", activeMatch: "^/(guide|migration)/" },
  { text: "Module reference", link: "/api/", activeMatch: "^/api/" },
  { text: "Examples", link: "/examples/", activeMatch: "^/examples/" },
  { text: "Changelog", link: "/changelog" },
  {
    // The version the site documents: the latest release, built from its tag
    text: `v${packageJson.version}`,
    items: [
      { text: "npm", link: "https://www.npmjs.com/package/@thainanluiz/tssuper" },
      { text: "GitHub", link: "https://github.com/thainanluiz/TSSuper" },
    ],
  },
];

export const sidebar: DefaultTheme.SidebarItem[] = [
  {
    text: "Guide",
    items: [
      { text: "Getting started", link: "/guide/getting-started" },
      { text: "API reference", link: "/guide/" },
      { text: "Runtime support", link: "/guide/runtime-support" },
      { text: "Versioning policy", link: "/guide/versioning" },
      {
        text: "Migration",
        link: "/migration/",
        items: [{ text: "From 0.0.12 to 0.1.0", link: "/migration/0.1.0" }],
      },
    ],
  },
  {
    text: "Module reference",
    items: [
      { text: "Modules", link: "/api/" },
      { text: "math", link: "/api/math" },
      { text: "delay", link: "/api/delay" },
      { text: "async", link: "/api/async" },
      { text: "is", link: "/api/is" },
    ],
  },
  {
    text: EXAMPLES,
    items: [
      { text: "How the examples are written", link: "/examples/" },
      // The generator of the example pages adds its items here, after this
      // comment: one collapsed group per module, in the order math, delay,
      // async and is, each with one link per function, in the order of
      // examples/README.md.
    ],
  },
  { text: "Changelog", link: "/changelog" },
];
