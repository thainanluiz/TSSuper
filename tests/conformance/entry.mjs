// Runs the checks on the ESM build: the package imported by its name, from
// node_modules of the temporary project (see run.mjs). Exits with 1 if a
// check fails.
import * as root from "@thainanluiz/tssuper";
import * as async from "@thainanluiz/tssuper/async";
import * as delay from "@thainanluiz/tssuper/delay";
import * as is from "@thainanluiz/tssuper/is";
import * as math from "@thainanluiz/tssuper/math";
import { report, run } from "./checks.mjs";

const failed = report(await run(root, { async, delay, is, math }), "import (ESM build)");
if (failed > 0) {
  if (typeof Deno !== "undefined") Deno.exit(1);
  process.exitCode = 1;
}
