/**
 * Checks the built documentation site; see site.mjs for what each check
 * covers. Build the site first:
 *
 *   npm run docs:build
 *   node tests/site/check.mjs
 *
 * Prints every problem and exits with 1 if there is any. `--dist <folder>`
 * checks a site built somewhere else, against this repository.
 */
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { DIST, checkSite } from "./site.mjs";

const root = join(import.meta.dirname, "../..");
const { values } = parseArgs({ options: { dist: { type: "string" } } });
const dist = values.dist === undefined ? join(root, DIST) : resolve(values.dist);

const TITLES = {
  build: "The build",
  pages: "Pages of the site map",
  links: "Links and files inside the site",
  anchors: "Anchors of the repository's files, as GitHub gives them",
  examples: "Example pages",
  repository: "Links to the site from the repository",
};

const problems = checkSite({ root, dist });
let count = 0;
for (const [check, found] of Object.entries(problems)) {
  if (found.length === 0) continue;
  count += found.length;
  console.log(`\n${TITLES[check]}: ${found.length} problem${found.length === 1 ? "" : "s"}`);
  for (const problem of found) console.log(`  ${problem}`);
}

if (count > 0) {
  console.log(`\n${count} problem${count === 1 ? "" : "s"} in the site.`);
  process.exitCode = 1;
} else {
  console.log("The site has every page of its map, and every link, anchor and example in it works.");
}
