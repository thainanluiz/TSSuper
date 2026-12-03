// Runs the checks in a browser page (see run.mjs). The page loads this file in
// one of two ways: bundled with esbuild (bundle.js), or as it is, with an
// import map that points the package's names to the ESM files of dist. The
// result is left in window.__conformance once every check has run, for
// Playwright to read.
import * as root from "@thainanluiz/tssuper";
import * as async from "@thainanluiz/tssuper/async";
import * as delay from "@thainanluiz/tssuper/delay";
import * as is from "@thainanluiz/tssuper/is";
import * as math from "@thainanluiz/tssuper/math";
import { run, runtime } from "./checks.mjs";

run(root, { async, delay, is, math }).then(
  (results) => {
    window.__conformance = { runtime: runtime(), results };
  },
  (error) => {
    window.__conformance = { runtime: runtime(), results: [], error: String(error?.stack ?? error) };
  }
);
