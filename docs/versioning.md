# Versioning policy

TSSuper follows [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html). This page explains how version numbers change and what counts as a breaking change.

## How the version number changes

### Before 1.0.0

While the major version is `0`:

| Change | Version bump | Example |
| --- | --- | --- |
| Breaking change | Minor | `0.1.3` → `0.2.0` |
| Anything else (new features, fixes) | Patch | `0.1.3` → `0.1.4` |

A release that contains a breaking change may contain new features and fixes as well.

With npm's default caret ranges, `^0.1.3` accepts `0.1.4` but not `0.2.0`, so a breaking release is never installed by an automatic update.

### From 1.0.0

Strict Semantic Versioning:

| Change | Version bump | Example |
| --- | --- | --- |
| Breaking change | Major | `1.4.2` → `2.0.0` |
| New backward-compatible feature | Minor | `1.4.2` → `1.5.0` |
| Backward-compatible fix | Patch | `1.4.2` → `1.4.3` |

## Public API

The public API is the contract that the rules above protect. It includes:

- **Exported names and signatures**: the namespaces of the package root (`math`, `delay`, `async`, `is`), the subpaths (`@thainanluiz/tssuper/math`, `@thainanluiz/tssuper/delay`, `@thainanluiz/tssuper/async`, `@thainanluiz/tssuper/is`), the functions they export, their parameters and the shape of what they return.
- **Exported types**, such as `math.RandomIntProps` and `delay.FixedDelayProps`.
- **Documented behavior**: what the functions are documented to do in the README, `FUNCTIONS.md` and the reference of each module in `docs/api`, which is generated from the TSDoc comments of the source code, including the value they return for an accepted input. The documentation site is built from these same files and says nothing about the functions that they don't, so it is not another source of documented behavior.
- **Errors**: the class of each error thrown (`TypeError` when a value has the wrong type, `RangeError` when the type is right but the value is not allowed, `Error` when the runtime lacks something the function needs, such as `crypto.getRandomValues()` for `math.secureRandomInt`), the exact text of its message, and when it is thrown: invalid input throws when the function is called, never through a returned promise, and before any error from the runtime. Errors that don't come from invalid input, such as an abort, reject the returned promise of a function that returns one. Their class, `name` and message are part of the public API too, and so is which error a function passes on, such as the error of the last call for `async.retry`, and the fact that it is passed on as it came, not wrapped.
- **Accepted inputs**: the values each parameter accepts.

The supported import paths are the package root (`@thainanluiz/tssuper`), the subpath of each module (`@thainanluiz/tssuper/math` and `@thainanluiz/tssuper/delay`, since 0.2.0, `@thainanluiz/tssuper/async`, since 0.2.2, and `@thainanluiz/tssuper/is`, since 0.3.2) and `@thainanluiz/tssuper/package.json`. Files inside `dist/` cannot be imported directly, and their names and layout can change in any release.

## Supported runtimes

The README's [Runtime support](https://github.com/thainanluiz/TSSuper/blob/main/README.md#runtime-support) section lists the runtimes that CI tests and the minimum versions that the code needs:

- **Tested:** Node.js 22, 24 and 26, Bun, Deno, and Chrome, Firefox and WebKit. CI runs conformance checks on the packed package in each of them, and the whole test suite on Node.js.
- **Minimum versions:** Node.js 22, which the `engines` field of `package.json` declares (`"node": ">=22"`, since 0.2.0), and Chrome and Edge 98, Firefox 97 and Safari 15.4, the oldest versions with every API the code uses.

These are breaking changes:

- **Dropping a tested runtime**, such as Bun or Deno.
- **Raising a minimum version:** the Node.js version in `engines`, which is done when the oldest supported version reaches its end of life, or a browser version, such as by using an API that Chrome 98 doesn't have.

These are not:

- **Testing a new runtime**, or a newer version of a tested one, such as Node.js 28.
- **Moving the tested version of Bun or Deno to a newer one.** Older versions then stop being tested, but they keep working unless the code changes. A change that makes the package fail on a version where it worked is breaking anyway, as the next section says.

## What counts as a breaking change

Any change that can make existing code stop compiling, throw where it did not or produce a different result, or make the package stop installing where it used to. For example:

- Removing or renaming an import path, or an exported namespace, function or type.
- Adding a required parameter, or changing the type of an existing one in an incompatible way.
- Changing the return type or the shape of a returned object in an incompatible way.
- Changing the value returned for an accepted input, even when the change fixes a bug, unless the documentation already promised the new value (see [Bug fixes](#bug-fixes)). Example: `math.formatNumber` returning `1.01` instead of `1` for `{ number: 1.005, decimalPlaces: 2 }`.
- Changing the class of a thrown error or the text of its message, or which error a function passes on, such as `async.retry` rejecting with the error of the first call instead of the last.
- Stricter validation: rejecting an input that used to be accepted. Example: `delay.fixedRepeater` throwing for `times: 2.5`, which used to run 3 times.
- Dropping a tested runtime, or raising a minimum version, such as the Node.js version in `engines` (see [Supported runtimes](#supported-runtimes)).

These changes are not breaking:

- Adding a new import path, namespace, function, exported type or optional parameter.
- Deprecating a function, type or option (see [Deprecation](#deprecation)).
- Testing a new runtime, or a newer version of a tested one (see [Supported runtimes](#supported-runtimes)).
- Accepting an input that used to throw.
- Fixing a function so that it does what its documentation already says (see [Bug fixes](#bug-fixes)).
- Changes to internal code that keep the public API intact.

### Bug fixes

Every bug fix changes behavior, so each one is classified by what the documentation (the README, `FUNCTIONS.md` and the reference in `docs/api`, generated from the TSDoc comments) said before the fix:

- **Not breaking:** the old behavior contradicted the documentation, and the fix makes the function do what it already promised. Code that depended on the old behavior depended on a bug. Example: `delay.fixedRepeater` documents that its promise resolves with the number of calls made, but when `cancel()` was called from inside the callback it resolved with one call less. That fix is listed under Fixed in the changelog, without the **Breaking** mark.
- **Breaking:** the documentation did not specify the old behavior, or was ambiguous about it, so code could reasonably depend on it. Example: `math.formatNumber` was documented to round to a number of decimal places, without saying how halves are rounded, and returned `1` for `{ number: 1.005, decimalPlaces: 2 }`. Returning `1.01` fixes a bug, but it changes a result that nothing in the documentation ruled out, so it is breaking.

A fix that rejects an input the function used to accept is always breaking, even when the documentation already excluded that input: calls that used to work would start to throw. When it is not clear which case applies, the fix is treated as breaking.

## Deprecation

A deprecated function, type or option still works exactly as documented, including its error messages, and still gets bug fixes, but a better replacement exists and it will be removed in a future release. Deprecation is announced in three places, and each one names the replacement:

- under **Deprecated** in the changelog;
- in the `@deprecated` tag of its documentation comment: editors then show its name struck through, and the reference of its module marks it;
- in `FUNCTIONS.md`.

Deprecating something is not a breaking change: code that uses it keeps compiling and running with the same results. TSSuper never prints a warning at run time. Linters can be set to report deprecated APIs; that is a choice of the project that uses them.

Removing a deprecated function, type or option is a breaking change. It is made only in a breaking release, never in the release that deprecated it, and listed under **Removed** in the changelog, marked **Breaking**. The changelog entry that deprecates something says how long it stays at least, for example "not before 1.0.0".

## How changes are announced

Every release is listed in [`CHANGELOG.md`](https://github.com/thainanluiz/TSSuper/blob/main/CHANGELOG.md), following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Breaking changes are marked **Breaking** and describe what changed and what to do about it. Deprecations are listed under **Deprecated**, with the replacement.
