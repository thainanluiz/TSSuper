/** A measured case, as the baseline files keep it; times in nanoseconds per call. */
export type Result = {
  name: string;
  group: string;
  fn: string | null;
  n: number | null;
  calls: number;
  native: string | null;
  p50Ns: number;
  meanNs: number;
  rmePercent: number;
  samples: number;
  perElementNs: number | null;
};

/**
 * A run of the benchmark, as tests/bench/run.mjs saves it (schema 2). A file
 * of schema 1 also has an anchor and a ratio to it per case, which the
 * comparison ignores.
 */
export type Run = {
  schema: 1 | 2;
  package: string;
  commit: string | null;
  date: string;
  runtime: { name: "node" | "bun"; version: string };
  machine: { os: string; arch: string; cpu: string; cores: number };
  tinybench: string;
  githubRun: string | null;
  cases: Result[];
};

export type Change = {
  name: string;
  change: number | null;
  flag: "slower" | "faster" | "new" | "gone" | null;
};

export type Comparison = { comparable: boolean; changes: Change[]; notes: string[] };

export declare const FLAG_ABOVE: number;
export declare function formatNs(ns: number): string;
export declare function formatChange(change: number): string;
export declare function formatRatio(ratio: number): string;
export declare function runtimeLabel(run: Pick<Run, "runtime">): string;
export declare function environmentLabel(run: Run): string;
export declare function compare(after: Run, before: Run): Comparison;
export declare function textReport(run: Run, comparison?: Comparison): string;
export declare function markdownReport(run: Run, comparison?: Comparison): string;
