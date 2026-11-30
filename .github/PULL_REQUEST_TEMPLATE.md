<!-- Thanks for contributing! The contributing guide explains each step: https://github.com/thainanluiz/TSSuper/blob/main/CONTRIBUTING.md#pull-requests -->

## What and why

<!-- What does this pull request change, and why? If it fixes an issue, write "Fixes #123". -->

## Checklist

- [ ] **Tests.** I added or updated tests in `tests/` for the behavior I changed. A bug fix comes with a test that fails without the fix. Coverage is still 100% (`npm test -- --coverage`).
- [ ] **Documentation.** If users see the change, I updated the TSDoc comments in `src/`, ran `npm run docs` and committed the regenerated `docs/api/`, and updated `FUNCTIONS.md`, the README and the examples where they describe it.
- [ ] **Changelog.** I added an entry under `[Unreleased]` in `CHANGELOG.md`, under Added, Changed, Deprecated, Removed or Fixed, marked **Breaking** if the [versioning policy](https://github.com/thainanluiz/TSSuper/blob/main/docs/versioning.md) says so. Changes that users don't notice, such as tests, CI or internal refactoring, don't need an entry.
  - Outside contributors: end the entry with this line, using your GitHub username and the number of this pull request (you can add it after opening the pull request):
    `Thanks to [@<user>](https://github.com/<user>) ([#<pr>](https://github.com/thainanluiz/TSSuper/pull/<pr>)).`
- [ ] **Checks.** `npm run typecheck`, `npm test` and `npm run check:package` pass, and so do `npm run test:smoke` if I changed the build or `package.json` and `npm run test:examples` if I changed `src/` or `examples/`.
