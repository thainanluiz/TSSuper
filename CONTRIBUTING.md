# Contributing to TSSuper

Thanks for helping improve TSSuper. This guide covers the local setup, the project layout, the conventions every function follows and what every pull request needs.

Everyone who takes part in the project follows the [Code of Conduct](CODE_OF_CONDUCT.md). To report a security vulnerability, don't open an issue: follow the [security policy](SECURITY.md).

## Reporting bugs and suggesting features

[Open an issue](https://github.com/thainanluiz/TSSuper/issues/new/choose) and choose the bug report or the feature request form. For a new function or a change to an existing one, open a feature request before writing the code, so the API can be agreed first.

## Setup

You need npm and Node.js 22.18 or later: the examples check runs TypeScript files directly, which needs 22.18. CI tests Node.js 22, 24 and 26.

```sh
git clone https://github.com/thainanluiz/TSSuper.git
cd TSSuper
npm ci
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Type-checks in three steps: `src/` on its own, without Node.js or DOM typings (see [Runtime-agnostic code](#runtime-agnostic-code)); then `src/` and `tests/` together; then `examples/`, with its own `examples/tsconfig.json`, which treats each example as an ES module so it can use `await` at the top level. |
| `npm test` | Runs the test suite in `tests/` once, with Vitest. To run only some of the tests, see [Running part of the tests](#running-part-of-the-tests). |
| `npm run build` | Builds `dist/` with tsup: CommonJS, ESM and type declarations. |
| `npm run check:package` | Builds the package, then checks it with publint and Are the Types Wrong (`@arethetypeswrong/cli`). |
| `npm run test:smoke` | Builds and packs the package as `npm publish` would, installs the tarball in a temporary project, and checks it from CommonJS, ES modules and TypeScript. |
| `npm run test:examples` | Builds the package, runs every example in `examples/` and checks that it prints what it documents, with `// =>` comments or an `Example output` block (see [Checking the output](examples/README.md#checking-the-output)). It also runs, with the same rules, the code blocks with `// =>` in the TSDoc comments of `src/`, the README and `FUNCTIONS.md`, and the fixtures of the checker itself. |
| `npm run test:conformance` | Builds and packs the package, then runs the conformance checks on it: with `import` and `require` in Node.js, Bun and Deno, and in a page in Chrome, Firefox and WebKit, both from a bundle and from an import map. Without options it uses the runtimes and browsers it finds and skips the others with a warning; `-- --runtime <name>` picks one, and `-- --all`, which CI uses, requires all six. See [Testing on other runtimes](#testing-on-other-runtimes). |
| `npm run bench` | Builds the package and measures its functions on Node.js, each next to native code that does a similar job. It only reports: it fails when a case breaks, never because of the times. See [Running the benchmark](#running-the-benchmark). |
| `npm run docs` | Generates the reference of each module in `docs/api/` from the TSDoc comments in `src/`, with TypeDoc. It fails on any warning, such as an export or a property without documentation, an unknown tag or a broken link. |
| `npm run docs:build` | Runs `npm run docs`, then builds the documentation site from `docs/` with VitePress, in `docs/.vitepress/dist`. It fails on a link to a page that doesn't exist. See [Building the documentation site](#building-the-documentation-site). |
| `npm run docs:dev` | Serves the documentation site on your machine and reloads a page when you edit it. It is a server: it runs until you stop it. |

Before opening a pull request, see [Pull requests](#pull-requests).

`prepublishOnly` runs automatically before `npm publish`; you don't need to call it.

To run an example, see [`examples/README.md`](examples/README.md).

### Running part of the tests

Arguments after `--` go to Vitest:

```sh
npm test -- sleep                       # test files whose path contains "sleep"
npm test -- tests/delay/sleep.test.ts   # one test file
npm test -- -t "validation order"       # tests whose full name matches a regular expression
```

- The full name of a test joins the names of its `describe` blocks and its own name with ` > `, so `npm test -- -t "sleep > validation order"` runs only that group of `sleep` tests.
- Coverage is measured over all of `src/`, so `--coverage` with only part of the tests fails the 100% thresholds. Check coverage with the whole suite: `npm test -- --coverage`.

### Testing on other runtimes

The test suite runs on Node.js. `npm run test:conformance` checks the packed package where users run it: with `import` and `require` in Node.js, Bun and Deno, and in a page in Chrome, Firefox and WebKit. For each of the 25 functions it makes a valid call, and for the 21 that throw on invalid input it checks an exact error message. It also checks what can differ between runtimes, such as real timers, aborting, `crypto` and the exact results of the sums, means and medians of `math` (see [Runtime support](README.md#runtime-support)).

What it needs, besides Node.js:

- **Bun and Deno**, installed with their official installers ([Bun](https://bun.sh/), [Deno](https://deno.com/)), on the `PATH`, or with their paths in the `CONFORMANCE_BUN` and `CONFORMANCE_DENO` environment variables. Don't install Bun with `npx bun`: with npm 12 it leaves a placeholder of a few hundred bytes instead of the real binary. CI tests Bun 1.4.4 and Deno 2.9.8.
- **Chrome or Edge**, already installed, for the Chrome checks. On Windows, Edge always is.
- **The Firefox and WebKit builds of Playwright**, downloaded once with `npx playwright-core install firefox webkit` (about 190 MB). On Windows and macOS that is all they need. On Linux they also need some system libraries: install them once with `npx playwright-core install-deps firefox webkit`, which asks for `sudo`. CI runs these two on macOS for that reason, and Node.js, Bun, Deno and Chrome on Linux.

```sh
npm run test:conformance                     # every runtime and browser it finds
npm run test:conformance -- --runtime deno   # one of node, bun, deno, chromium, firefox or webkit
npm run test:conformance -- --all            # all six, as CI runs it
```

Without a runtime or a browser, the command skips it with a warning, so you can run it with only Node.js installed. With `--all`, a missing one fails the run. Deno needs no permission from you: the command gives it only read access to the temporary project it creates.

### Running the benchmark

The benchmark in `tests/bench/` measures the build in `dist/` with [tinybench](https://github.com/tinylibs/tinybench). It times each function next to native code that does a similar job, such as a `for` loop that adds the same numbers, `Float64Array.prototype.sort`, `Math.random` or `Promise.all`. It runs on Node.js and on Bun, installed as in [Testing on other runtimes](#testing-on-other-runtimes):

```sh
npm run bench                          # Node.js: builds the package, then measures every case
npm run bench -- --filter sumDecimal   # only the cases whose name contains "sumDecimal"
npm run build                          # Bun: build first, as the script reads dist/
bun tests/bench/run.mjs
```

A full run takes about a minute. Run nothing else meanwhile: two benchmarks running at the same time slow each other down. The options go after `--` with npm and right after the script with Bun:

- `--filter <text>`: only the cases whose name contains the text.
- `--save <file>`: writes the results as JSON, in the format of the baseline.
- `--compare <file>`: shows how each case changed against a saved JSON.
- `--summary <file>`: appends the report in Markdown, as the workflow does for its job summary.

**It never fails because of the times.** Before measuring, it runs each case once and checks the result, and it exits with an error only when a case throws or returns an unexpected result. The times depend on the machine and on its load, so they only inform. `npm test` also runs every case once, against `src/` and without timing it, so a renamed function or a changed parameter fails the tests rather than the next benchmark.

**Reading the report.** For each case it shows:

- the median time per call (p50);
- the time per element, for the cases that work on an array;
- the relative margin of error and the number of samples;
- its time as a multiple of its native counterpart's, such as `1.5x for loop`.

**Comparing two runs.** To see what a change does, measure it on one machine, in one session: save a run before the change, outside the repository, and compare a run after it with that file. Run it again to confirm a change before you rely on it.

```sh
npm run bench -- --save ../bench-before.json      # before the change
npm run bench -- --compare ../bench-before.json   # after it
```

The comparison shows the change of each case's time per call, in the Change column. With `--filter`, it compares only the cases that match. A function of the package whose time changed by more than 1.5 times, either way, is flagged `⚠ slower` or `faster`. The native cases are references and are never flagged, and a smaller change shows in the column without a flag. A flag only informs.

Flags need two runs on the same runtime and version, and on the same CPU model and number of cores: a CPU model alone changes some cases by more than twice. When the two runs differ in any of these, a note says so and nothing is flagged.

**The baseline.** `tests/bench/baseline/node.json` and `bun.json` hold one run of the [Benchmark workflow](.github/workflows/bench.yml), on a GitHub runner, with the Node.js and Bun versions set in the workflow. Each file records:

- the version of the package and the commit it measured, which is not the commit that added the file;
- the date and the id of the workflow run;
- the runtime and its version;
- the machine: operating system, architecture, CPU model and number of cores;
- the version of tinybench.

Its numbers describe that runner at that commit. They are neither a target nor a promise of speed, and a run on another machine will differ. Each run of the workflow compares against them, but it flags a change only when its runner has the baseline's CPU model: GitHub's runners come with several. Don't save a local run over them: the baseline comes only from the workflow.

**Updating the baseline.** The Benchmark workflow runs only when a maintainer starts it, from Actions > Benchmark > Run workflow, and it never fails because of the times. It measures Node.js and then Bun on the same runner, shows each against the committed baseline in the job summary, and uploads the two files as the artifact `bench-baseline`, kept for 90 days. To make a run the new baseline:

1. Run the commands that its job summary prints, which include the id of the run. They need the [GitHub CLI](https://cli.github.com/), logged in:

   ```sh
   rm -f tests/bench/baseline/node.json tests/bench/baseline/bun.json
   gh run download <run id> --repo thainanluiz/TSSuper --name bench-baseline --dir tests/bench/baseline
   ```

   The old files go first because `gh run download` doesn't overwrite a file.
2. Commit `node.json` and `bun.json`.

### Building the documentation site

The documentation site, at [thainanluiz.github.io/TSSuper](https://thainanluiz.github.io/TSSuper/), is built with [VitePress](https://vitepress.dev/) from `docs/`, and published to GitHub Pages with each release (see [Releasing](#releasing)), so it always shows the version on npm.

```sh
npm run docs:build   # regenerates docs/api, then builds the site in docs/.vitepress/dist
npm run docs:dev     # serves the site on your machine while you write; stop it with Ctrl+C
```

- **Check with `npm run docs:build`.** It fails on a link to a page that doesn't exist and on text that VitePress can't compile, such as `{{` outside a code span. CI builds the site on every push and pull request, and also checks every link and anchor of the result.
- **`npm run docs:dev` is a server.** It listens only on your machine and runs until you stop it with Ctrl+C. Use it while you write, and stop it when you're done.
- **Edit the source, not the page.** Most pages of the site hold no text of their own: they include `README.md`, `FUNCTIONS.md`, `CHANGELOG.md` and `docs/versioning.md`, whole or by region, with `<!--@include: …-->`. A region is marked in the source file with `<!-- #region name -->` and `<!-- #endregion name -->`, which GitHub and npm don't show. When you move text, keep it inside its region. In a file included by region, text outside every region doesn't show on the site, such as the badges and the link to the site at the top of the README. The reference in `docs/api` is generated from `src/`, and the example pages from `examples/`.
- **Headings have the same anchors as on GitHub,** so a link such as `FUNCTIONS.md#mathround` works in both. Published versions link to many of these anchors from their README and type declarations, so rename a heading only when you must.
- **The navigation bar and the sidebar** are in `docs/.vitepress/nav.mts`. A new page needs an entry there.

## Project structure

```text
src/
  index.ts                  the package root: exports each module as a namespace
                            (math, delay, async, is)
  globals.d.ts              the only runtime globals src/ may use (timers and
                            AbortController)
  utils/                    internal helpers shared by the modules, not exported
  <module>/
    index.ts                re-exports the module's functions and types; it is
                            also the entry of the subpath @thainanluiz/tssuper/<module>
    docs.ts                 the module's page in docs/api/: its comment, tagged
                            @module, is the introduction of the page
    functions/
      <fn>.ts               one public function per file
      index.ts              barrel
    types/
      <fn>Props.ts          the props type of each function (<fn>Options.ts
                            for a function that takes a value and options)
      index.ts              barrel
    utils/                  internal helpers, not exported
tests/
  <module>/<fn>.test.ts     tests for each function
  index.test.ts             the namespaces and functions of the package root
  package.test.ts           package.json against the rest of the repository
  docBlocks.test.ts         compiles the TypeScript code blocks of the
                            documentation: src/, README.md, FUNCTIONS.md, docs/
  tsdoc.test.ts             checks on the TSDoc in src/ that the reference
                            generator doesn't make
  types/                    type tests (*.test-d.ts), checked by the type check,
                            and the public types compiled in other environments
  helpers/                  shared test utilities
  examples/                 the checker of the examples and of their output
                            (npm run test:examples), and where they must be
  conformance/              the conformance checks on every tested runtime
                            (npm run test:conformance)
  smoke/                    the smoke test of the packed package
                            (npm run test:smoke)
  site/                     the checks of the built documentation site
  bench/                    the benchmark (npm run bench) and its baseline
examples/
  <module>/<fn>/            the examples of each function, numbered from
    NN-what-it-shows.ts     01-basic.ts to the advanced ones (see examples/README.md)
  <module>/<fn>.ts          index files that published versions link to (math and
                            delay): only comments that point to the folder
docs/                       guides and policies, and the documentation site
  .vitepress/               the configuration of the site; nav.mts holds its
                            navigation bar and sidebar
  index.md, guide/,         pages of the site that include README.md,
  migration/index.md,       FUNCTIONS.md, CHANGELOG.md and docs/versioning.md
  changelog.md              instead of copying them
  api/                      the reference of each module, generated from src/ by
                            npm run docs (don't edit it by hand)
  migration/0.1.0.md        the migration guide from 0.0.12
  versioning.md             the versioning policy
```

## API conventions

- **One props object, or one value and options.** A function takes a single object argument, typed as `<Fn>Props` (for example `RandomIntProps`) and exported from the module's `types/` folder. Named props keep calls readable and let new optional props be added without changing the order of arguments. The exception is a function whose only required input is a single value: it takes that value as its first argument, followed by an optional options object typed as `<Fn>Options`, so the common call is just `fn(value)` and options are added as `fn(value, { ...options })`. For example, `delay.sleep(ms, options?)` takes `SleepOptions`, and is called as `sleep(500)` or `sleep(500, { signal })`. Functions added before this rule was introduced in 0.2.0, such as `delay.fixedDelay`, keep their props object: changing them would be a breaking change. A type guard, such as `is.isArray`, takes only the value, and `is.assert(value, message?)` takes a message after it, as `assert` does everywhere else.
- **Type guards.** A guard takes one value of any type and returns `true` or `false`, with a type predicate (`value is T`) that contains only values it returns `true` for, so that the `else` branch is right too. It validates nothing and never throws, even for a value that throws when inspected, such as a revoked proxy: it returns `false` then. Add a guard only where a built-in check, such as `typeof` or `Array.isArray`, gets the answer or the type wrong.
- **Validate first.** At the start of the function, before any side effect such as starting a timer, check that the argument is an object (not `null`, an array or a function), then each prop in the order the props type declares them, and relations between props last. A function that takes a value and options checks the value first, then that the options argument, if defined, is an object (`options must be an object if defined`), then each option in order. Validation is synchronous: a function that returns a promise throws on the call instead of rejecting the promise. This order is documented once, in the conventions of [`FUNCTIONS.md`](FUNCTIONS.md#conventions), not in each function: a function that doesn't follow it says so in its `@remarks`.
- **Clear errors.** Throw a `TypeError` when a value has the wrong type (including `null` and a missing required prop) and a `RangeError` when the type is right but the value is not allowed (out of range, not an integer, not finite, or in an invalid relation with another prop). The message names the prop and the whole rule, for example `ms must be a positive number (at most 2147483647)`, and is the same for both classes, so the class tells which part failed. The class and the text of error messages are part of the public API: changing them is a breaking change.
- **Document in TSDoc.** Every export of a module, and every property of its types, has a documentation comment. `npm run docs` generates the reference of each module in `docs/api/` from these comments, and editors show them on hover. Follow the existing functions:
  - a one-sentence summary, then `@remarks` for the rest: details, edge cases and environment notes;
  - `@param name - description`, without a type in braces, and `@returns`, which also describes each member of a returned object, such as `promise` and `cancel`;
  - one `@throws` per error class, with the class in a code span, followed by one line per message, ``- `message`: when it is thrown``, in the order the function checks them;
  - the meaning, limits and default of each property in its own comment, with the default in words ("Defaults to `10`."), not with `@defaultValue`;
  - an `@example` with the call and its result, in at most 8 lines and without a scenario, such as `console.log(round(2.5)); // => 3`, and an `@see` that links to the folder of its examples, `examples/<module>/<fn>/`. Edge cases and error messages go in `@remarks` and `@throws`, not in the example. `npm run test:examples` runs every block with `// =>` and checks each result. A block that calls `fetch` can't run, so it uses plain comments instead of `// =>`;
  - `@since` with the version that adds the export, and on a property added after its type;
  - on an export that is being replaced, `@deprecated` with the replacement and how long it stays at least, following the [deprecation policy](docs/versioning.md#deprecation). It keeps its `@since`.

  `npm test` fails if a type in braces follows `@param`, `@returns` or `@throws` (TypeDoc drops it without a warning, and with it the error class), or if an export has no `@since`.
- **Work that waits can be stopped.** Functions that schedule work, like `delay.fixedDelay` and `delay.fixedRepeater`, return `{ promise, cancel }`: calling `cancel()` clears every pending timer and resolves the promise right away. A function that only waits, like `delay.sleep`, returns the promise itself. So does a function whose promise has no value that `cancel()` could resolve it with, like `async.retry`, which resolves with the result of a call: it is stopped only by its `signal`. A function that returns another function to call instead of a promise, like `async.debounce`, gives that function `cancel()`, `flush()` and `pending()`, to drop the waiting call, run it now or ask whether there is one. Every such function accepts a `signal` (see [Stopping early with a signal](FUNCTIONS.md#stopping-early-with-a-signal)).
- **Abort signals.** Every function that waits accepts an optional `signal`, typed `AbortSignalLike | undefined` (never the global `AbortSignal` type, which needs the DOM or Node.js typings), and validated after the other props. Check it by its shape, not with `instanceof`. If it is already aborted, return a promise that is already rejected, without starting a timer. When it aborts, clear the timers and reject with `signal.reason`, or with an `Error` named `AbortError` and the message `This operation was aborted` when there is no reason. Remove the abort listener whenever the work ends, however it ends. A function that returns another function instead of a promise, like `async.debounce`, has no promise to reject: if the signal is already aborted, return a function that never runs and add no listener; when it aborts, drop the waiting call and turn the function off for good. Its listener stays until the signal aborts, and the documentation must say so. The shared helpers are in `src/utils/abortSignal.ts`.
- **No runtime dependencies.** The package has none, and new ones need maintainer approval. Development tools go in `devDependencies`.

See the [versioning policy](docs/versioning.md) for everything that counts as public API.

## Runtime-agnostic code

Code in `src/` must run on every runtime in [Runtime support](README.md#runtime-support): the tested ones, Node.js, Bun, Deno, Chrome, Firefox and WebKit, and the minimum versions the README declares, Chrome and Edge 98, Firefox 97 and Safari 15.4.

- Use only the ECMAScript standard library (ES2020) and the globals declared in `src/globals.d.ts`: the four timer functions, `setTimeout`, `clearTimeout`, `setInterval` and `clearInterval`, and `AbortController`, which the functions of `async` use to give the work they run a signal of its own.
- The one exception is `crypto.getRandomValues()`, for functions that need secure randomness, such as `math.secureRandomInt`:
  - read `crypto` from `globalThis` when the function is called, never when the module loads: a read at the top level counts as a side effect for bundlers, which then can't drop the module, and it would miss a polyfill installed after the import;
  - call `getRandomValues` as a method of `crypto`, never detached from it: Bun throws a `TypeError` for a detached call;
  - type it locally by its shape, as `src/` has no DOM or Node.js typings;
  - if the runtime lacks it, throw an `Error`, after validating the input.

  Don't add it to `src/globals.d.ts`: some runtimes lack it.
- Don't use Node.js-only APIs (`fs`, `process`, `Buffer`, `NodeJS.*` types) or browser-only APIs (`window`, `document`).
- Keep timer handles in local variables typed as `ReturnType<typeof setTimeout>` (or `ReturnType<typeof setInterval>`), and never expose them in the public API: their type differs between runtimes.
- Only add a global to `src/globals.d.ts`, or use a newer feature of one, if it exists in every one of these runtimes, in the minimum versions too. An API that Chrome 98, Firefox 97 or Safari 15.4 lacks raises a minimum version, which is a breaking change (see the [versioning policy](docs/versioning.md#supported-runtimes)).

`npm run typecheck` enforces the set of APIs: `src/tsconfig.json` checks `src/` with no Node.js or DOM typings, so any API outside that set fails to compile. `npm run test:conformance` checks that the packed package behaves the same on each tested runtime (see [Testing on other runtimes](#testing-on-other-runtimes)). The minimum versions aren't tested: check the versions in the compatibility tables of MDN before using an API for the first time. Tests and examples run on Node.js and may use Node.js and Vitest APIs.

## Pull requests

These steps apply to every change, from a one-line fix to a new function, and the pull request template lists them as a checklist:

1. **Tests.** Add or update tests in `tests/` for the behavior you change. A bug fix comes with a test that fails without the fix. Coverage must stay at 100%: run `npm test -- --coverage` to check it.
2. **Documentation.** If the change affects what users see, update the TSDoc comments in `src/`, run `npm run docs` and commit the regenerated `docs/api/`, and update `FUNCTIONS.md`, the README and the examples where they describe it.
3. **Changelog.** Add an entry under `[Unreleased]` in `CHANGELOG.md`, under Added, Changed, Deprecated, Removed or Fixed. Mark it **Breaking** if the [versioning policy](docs/versioning.md) says so. Changes that users don't notice, such as tests, CI or internal refactoring, don't need an entry. Entries for changes from outside contributors end by crediting the author and the pull request, which you can add once the pull request has a number: `Thanks to [@<user>](https://github.com/<user>) ([#<pr>](https://github.com/thainanluiz/TSSuper/pull/<pr>)).`
4. **Checks.** Run `npm run typecheck`, `npm test` and `npm run check:package`, plus `npm run test:smoke` if you changed the build or `package.json`, and `npm run test:examples` if you changed `src/`, `examples/` or a code block of the README or `FUNCTIONS.md`. If you changed `src/` or the build, also run `npm run test:conformance` on the runtimes you have (see [Testing on other runtimes](#testing-on-other-runtimes)). If you changed the documentation, in `docs/`, the README, `FUNCTIONS.md`, `CHANGELOG.md` or the TSDoc comments, also run `npm run docs:build` (see [Building the documentation site](#building-the-documentation-site)). CI runs all of them on Node.js 22, 24 and 26, with test coverage and an audit of runtime dependencies, the conformance checks on Bun, Deno, Chrome, Firefox and WebKit, and the build of the site, on Node.js 24.

## Checklist for a new function

1. Implement it in `src/<module>/functions/<fn>.ts`. Validate the input first, in the order of the [API conventions](#api-conventions): the argument, then each prop in the order its type declares them, then the relations between props. Document it in TSDoc: `@throws` for every error message, an `@example`, an `@see` to its example and `@since`.
2. Add its props type in `src/<module>/types/<fn>Props.ts` (or its options type in `<fn>Options.ts`, see [API conventions](#api-conventions)), with a TSDoc comment on the type, including `@since`, and on each prop.
3. Export both from the barrels: `functions/index.ts` and `types/index.ts`. The function is then available from the package root and from the module's subpath. For a new module, also:
   - export it as a namespace in `src/index.ts`;
   - publish its subpath: add the module to `MODULES` in `tsup.config.ts`, and add `./<module>` to `exports` and `<module>` to `typesVersions` in `package.json`, following the existing modules;
   - check the subpath in the smoke test, `tests/smoke/smoke.mjs`.
4. Write tests in `tests/<module>/<fn>.test.ts` that use the public API (the namespaces), not internal files. Cover valid inputs, edge cases and every error, checking both its class and its message. Add the function to the conformance checks too, in `tests/conformance/checks.mjs`: to `MODULES`, and with a valid call and, if it validates its input, an error. They run on every tested runtime with `npm run test:conformance`.
5. Add a folder of examples, `examples/<module>/<fn>/`, with a file for each real use of the function, up to about five, that go from the basic use to the advanced ones: `01-basic.ts` with the main use, then `02-…`, `03-…`, each adding one thing, such as an option, handling an error, stopping early or combining the function with another one. Name them `NN-what-it-shows.ts` in kebab-case, numbered from `01` without gaps, and follow [How the examples are written](examples/README.md#how-the-examples-are-written): one real task per file, imports by name from the subpath, at most 25 lines for `01-basic.ts` and 35 for the others. Edge cases and error messages belong in the TSDoc comments. Add the folder to the table in `examples/README.md`, and run `npm run test:examples`; [Checking the output](examples/README.md#checking-the-output) explains the `// =>` comments and how random values are compared. `npm test` checks that every function has its folder.
6. Run `npm run docs` to regenerate `docs/api/`. Add the function to its module in `FUNCTIONS.md`, with links to its reference and to its examples folder, and add a row to the table of its module in the README.
7. Follow the [pull request steps](#pull-requests): a changelog entry (under Added) and the checks.

## Releasing

Releases are published to npm by GitHub Actions when a version tag is pushed, never from a local machine. For maintainers:

1. Make sure `main` is up to date and its CI run is green.
2. In `CHANGELOG.md`, rename `[Unreleased]` to the new version and today's date, add an empty `[Unreleased]` section above it, and update the comparison links at the bottom. Commit this on `main`.
3. Pick the bump with the [versioning policy](docs/versioning.md) and run `npm version patch` or `npm version minor` (`npm version major` only from 1.0.0 on). With a clean working tree, it updates the version in `package.json` and `package-lock.json`, commits, and creates the tag `vX.Y.Z`.
4. Push the commit and the tag with `git push --follow-tags`.

Pushing the tag starts the [Publish workflow](.github/workflows/publish.yml), which you can follow in the Actions tab. It:

- checks that the tag is `v` followed by the version in `package.json`, and that the tagged commit is on `main`. Prerelease versions, such as `1.2.0-rc.1`, are refused;
- runs the type check, the tests with coverage, `check:package`, the smoke test, the audit of runtime dependencies and the conformance checks on every tested runtime. Unlike CI, it doesn't run the examples check, as the examples are not published, or build the site before publishing;
- packs the tarball, and a separate job publishes exactly that tarball with npm Trusted Publishing (OIDC, so no npm token is stored in GitHub) and a provenance statement. Only that job can request the publishing identity, and it runs no package code;
- once the package is published, builds the documentation site from the same tag and deploys it to GitHub Pages, so the site shows the version that npm has. To deploy it again, for example after a failed deploy, run the Pages workflow by hand with the tag.

If the workflow fails, fix the problem on `main` and release a new version. Don't move or reuse a tag that was already pushed. A version published to npm can never be published again, even after it is unpublished.

Publishing depends on the package's trusted publisher settings on npmjs.com (workflow `publish.yml`, environment `npm`), which the maintainer configures once.

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
