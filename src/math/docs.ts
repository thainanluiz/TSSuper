/**
 * Random numbers, rounding, limits and statistics: {@link randomInt},
 * {@link randomFloat}, {@link secureRandomInt}, {@link round}, {@link clamp},
 * {@link sumDecimal}, {@link sumBinary}, {@link meanDecimal},
 * {@link meanBinary}, {@link medianDecimal} and {@link medianBinary}. Only
 * {@link secureRandomInt} is suitable for values that must be hard to
 * predict. {@link formatNumber} is deprecated: use {@link round}, which rounds
 * the same way. {@link sum}, {@link mean} and {@link median} are deprecated
 * too: {@link sumBinary}, {@link meanBinary} and {@link medianBinary} give the
 * same results, the decimal functions add the numbers as JavaScript prints
 * them, and version 0.3.0 removes the three.
 *
 * Import the functions and types by name from `@thainanluiz/tssuper/math`,
 * added in 0.2.0, or use the `math` namespace of the package root, added in
 * 0.0.4.
 *
 * @module math
 */

// Entry point of the API reference (typedoc.json), not of the package. The
// module comment lives here because TypeScript copies the first comment of
// index.ts into the published type declarations, where editors would show it
// as the documentation of the first type of the `math` namespace.
export * from "./index";
