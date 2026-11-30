/**
 * Checks on package.json against the rest of the repository.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const root = join(__dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

/**
 * The Node.js versions the CI tests on, from the `node-version: [22, 24, 26]`
 * list in .github/workflows/test.yml. Each entry must be a major version
 * (quotes allowed); any other format fails here, so a change in the matrix is
 * noticed instead of being read wrong.
 */
function ciNodeVersions(): number[] {
  const lists = [
    ...read(".github/workflows/test.yml").matchAll(
      /^\s*node-version:\s*\[([^\]]*)\]/gm
    ),
  ];
  if (lists.length !== 1) {
    throw new Error(
      `expected one node-version list in test.yml, found ${lists.length}`
    );
  }

  return (lists[0]?.[1] ?? "").split(",").map((entry) => {
    const version = entry.trim().replace(/^(["'])(.*)\1$/, "$2");
    if (!/^\d+$/.test(version)) {
      throw new Error(
        `node-version entries must be major versions, found ${entry.trim() || "an empty entry"}`
      );
    }
    return Number(version);
  });
}

describe("package.json", () => {
  test("should require the oldest Node.js version the CI tests on, or newer", () => {
    const manifest = JSON.parse(read("package.json")) as {
      engines?: { node?: unknown };
    };
    const oldest = Math.min(...ciNodeVersions());

    expect(manifest.engines?.node).toBe(`>=${oldest}`);
  });
});
