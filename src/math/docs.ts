/**
 * Random numbers, rounding, limits and statistics: {@link randomInt},
 * {@link randomFloat}, {@link secureRandomInt}, {@link round}, {@link clamp},
 * {@link sumBinary}, {@link meanBinary} and {@link medianBinary}. Only
 * {@link secureRandomInt} is suitable for values that must be hard to
 * predict. {@link formatNumber} is deprecated: use {@link round}, which rounds
 * the same way. {@link sum}, {@link mean} and {@link median} are deprecated
 * too: {@link sumBinary}, {@link meanBinary} and {@link medianBinary} give the
 * same results, and version 0.3.0 adds functions that use the decimal values
 * of the numbers and removes the three.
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
