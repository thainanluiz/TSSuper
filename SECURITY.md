# Security policy

## Supported versions

Security fixes are released only for the latest minor version. While TSSuper is below 1.0.0, that is the latest 0.x minor version.

| Version | Supported |
| --- | --- |
| Latest 0.x minor version | Yes |
| Older minor versions, including every 0.0.x version | No |

For example, while the latest version is 0.3.x, a fix is released as the next 0.3.x version, or as 0.4.0 if it needs a breaking change (see the [versioning policy](https://github.com/thainanluiz/TSSuper/blob/main/docs/versioning.md)), and 0.2.x does not get it.

[npm](https://www.npmjs.com/package/@thainanluiz/tssuper) shows the latest version. When upgrading across minor versions, read the [changelog](https://github.com/thainanluiz/TSSuper/blob/main/CHANGELOG.md) and the [migration guides](https://github.com/thainanluiz/TSSuper/tree/main/docs/migration).

## Reporting a vulnerability

Please don't report a vulnerability in a public issue or pull request. Report it privately on GitHub:

1. Open the [**Security and quality** tab](https://github.com/thainanluiz/TSSuper/security) of the repository.
2. Click **Report a vulnerability**.
3. Fill in the form and click **Submit report**.

Only you and the maintainers can see the report. Include as much of this as you can:

- the affected versions;
- what an attacker can do (the impact);
- code that reproduces the problem;
- a suggested fix, if you have one.

If you're not sure whether a bug is a security problem, report it privately anyway.

## What happens next

The maintainer will reply in the report, keep you informed while a fix is prepared, and publish a security advisory on GitHub when the fixed version is released. The advisory credits you, unless you prefer not to be named. Please don't disclose the vulnerability publicly before the fixed version is out.

## Scope

TSSuper has no runtime dependencies, and its code uses only the ECMAScript 2020 standard library, timers, `AbortController` and, in `math.secureRandomInt`, the runtime's `crypto.getRandomValues()`.

**`math.secureRandomInt` is in scope.** It must return integers drawn from `crypto.getRandomValues()`, with every integer in the range equally likely. A result that doesn't come from `crypto.getRandomValues()`, or a bias that makes some integers more likely than others, is a vulnerability: report it privately, as described above.

These are not vulnerabilities in TSSuper:

- **Predictable output of `math.randomInt` and `math.randomFloat`.** They use `Math.random()`, which is not cryptographically secure, and the [documentation](https://github.com/thainanluiz/TSSuper/blob/main/FUNCTIONS.md#choosing-a-random-function) says not to use them where someone could gain by predicting the result.
- **A weakness of the runtime's own random number generator.** `math.secureRandomInt` is only as good as the `crypto.getRandomValues()` of the runtime it runs on. Report such a weakness to the runtime.
- **Too few random bits for a token or key.** One result of `math.secureRandomInt` has at most 53 bits of randomness, and the documentation says to use `crypto.randomUUID()` or `crypto.getRandomValues()` for tokens and keys.
- **Advisories for development dependencies** (`devDependencies`). They are not installed with TSSuper. Report them only if they can change the code that gets published.

## Verifying releases

Since version 0.1.0, every release is published to npm by the [Publish workflow](https://github.com/thainanluiz/TSSuper/blob/main/.github/workflows/publish.yml) on GitHub Actions, with npm Trusted Publishing, never from a personal machine. Each version has a provenance statement that links it to the commit and the workflow run that built it. To check the registry signatures and provenance of the packages installed in your project, run:

```sh
npm audit signatures
```
