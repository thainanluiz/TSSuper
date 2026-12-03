import { defineConfig, type Options } from "tsup";

type EsbuildPlugin = NonNullable<Options["esbuildPlugins"]>[number];

// Each module is built on its own and published as a subpath
// (@thainanluiz/tssuper/<module>), next to the root entry. A new module also
// needs its subpath in package.json ("exports" and "typesVersions").
const MODULES = ["math", "delay", "async", "is"];

// The root entry re-exports the built module files instead of bundling a
// second copy of them: dist/index.mjs is `import * as math from
// "./math/index.mjs"` (dist/index.js requires "./math/index.js"). The package
// then holds one copy of each function, the same through the root and the
// subpath, and bundlers can tree-shake the root namespaces.
const rootReexports: EsbuildPlugin = {
  name: "root-reexports",
  setup(build) {
    const extension = build.initialOptions.format === "esm" ? "mjs" : "js";
    const filter = new RegExp(`^\\./(${MODULES.join("|")})$`);
    build.onResolve({ filter }, (args) =>
      /[\\/]src[\\/]index\.ts$/.test(args.importer)
        ? { path: `${args.path}/index.${extension}`, external: true }
        : undefined
    );
  },
};

export default defineConfig({
  format: ["cjs", "esm"],
  entry: {
    index: "./src/index.ts",
    ...Object.fromEntries(MODULES.map((name) => [`${name}/index`, `./src/${name}/index.ts`])),
  },
  esbuildPlugins: [rootReexports],
  target: "es2020",
  dts: true,
  // No Node.js shims (__dirname, import.meta.url): the output must run in any runtime
  shims: false,
  skipNodeModulesBundle: true,
  clean: true,
  // Unminified output keeps function names readable in stack traces;
  // the consumer's bundler minifies the final application
  minify: false,
  sourcemap: true,
});
