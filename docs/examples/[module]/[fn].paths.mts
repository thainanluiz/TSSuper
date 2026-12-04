/**
 * The pages of /examples/<module>/<function>, one per folder of examples. The
 * Markdown of each page is made from the files of its folder: see
 * docs/.vitepress/examples.mts.
 */
import { examplePaths } from "../../.vitepress/examples.mts";

export default {
  // Makes the pages again when a file of examples changes, under docs:dev
  watch: ["../../../examples/**"],
  paths: () => examplePaths(),
};
