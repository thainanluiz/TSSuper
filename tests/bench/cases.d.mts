import type { async, math } from "../../src/index";

/** The namespaces of the package the cases call: the build or src. */
export type Library = { math: typeof math; async: typeof async };

/** A case of the benchmark; see cases.mjs. */
export type Case = {
  name: string;
  group: "statistics" | "per call" | "async";
  fn: string | null;
  n: number | null;
  calls: number;
  native: string | null;
  async: boolean;
  call: (index: number) => unknown;
  check: (value: unknown) => boolean;
};

export declare const SIZES: readonly number[];
export declare const LARGE: number;
export declare const ANCHOR: string;
export declare function defineCases(library: Library): { cases: Case[]; dispose: () => void };
