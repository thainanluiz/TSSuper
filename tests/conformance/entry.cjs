// Runs the checks on the CommonJS build: the package loaded with require, by
// its name, from node_modules of the temporary project (see run.mjs). Exits
// with 1 if a check fails.
"use strict";

const root = require("@thainanluiz/tssuper");
const subpaths = {
  async: require("@thainanluiz/tssuper/async"),
  delay: require("@thainanluiz/tssuper/delay"),
  is: require("@thainanluiz/tssuper/is"),
  math: require("@thainanluiz/tssuper/math"),
};

import("./checks.mjs").then(async ({ report, run }) => {
  const failed = report(await run(root, subpaths), "require (CommonJS build)");
  if (failed > 0) {
    if (typeof Deno !== "undefined") Deno.exit(1);
    process.exitCode = 1;
  }
});
