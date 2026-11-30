import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],

    // Undo every vi.spyOn (e.g. on Math.random) before each test
    restoreMocks: true,

    // Put back every global a test replaced with vi.stubGlobal (e.g. crypto)
    unstubGlobals: true,

    coverage: {
      provider: "v8",
      // Measure every source file, including the ones no test imports yet,
      // so a new function without tests lowers the coverage instead of hiding
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.d.ts"],
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
    },
  },
});
