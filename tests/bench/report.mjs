/**
 * The pure parts of the benchmark report (tests/bench/run.mjs): the units,
 * the comparison of two runs and the tables, as text and as Markdown. Tested
 * in tests/bench/cases.test.ts.
 */

/**
 * A function of the package whose time changed by more than this factor
 * (1.5 times slower or faster) is flagged, when both runs used the same CPU
 * model and the same runtime. In six runs of the workflow, on three CPU
 * models, the same code on the same CPU model changed by up to 1.46 times on
 * Node.js and 1.52 times on Bun (cases that are fast or slow for a whole
 * process, as the JIT happened to compile them), and by 1.1 times at the
 * 95th percentile. On different CPU models, it changed by up to 2.6 times,
 * and no ratio to a reference case took that out. A flag only informs.
 */
export const FLAG_ABOVE = 0.5;

/** Nanoseconds, with a unit: "0.85 ns", "95 ns", "13.5 µs", "104 ms", "1.20 s". */
export function formatNs(ns) {
  if (ns < 10) return `${ns.toFixed(2)} ns`;
  if (ns < 1e3) return `${ns.toFixed(0)} ns`;
  if (ns < 1e4) return `${(ns / 1e3).toFixed(2)} µs`;
  if (ns < 1e6) return `${(ns / 1e3).toFixed(1)} µs`;
  if (ns < 1e7) return `${(ns / 1e6).toFixed(2)} ms`;
  if (ns < 1e9) return `${(ns / 1e6).toFixed(1)} ms`;
  return `${(ns / 1e9).toFixed(2)} s`;
}

/** A fraction as a signed percentage: "+12%", "-3%", "0%". */
export function formatChange(change) {
  const percent = Math.round(change * 100);
  return `${percent > 0 ? "+" : ""}${percent}%`;
}

/** How many times a time is another: "0.9x", "12x", "6230x". */
export function formatRatio(ratio) {
  return `${ratio < 10 ? ratio.toFixed(1) : ratio.toFixed(0)}x`;
}

/** The runtime of a run, as "Node.js 24.11.0" or "Bun 1.4.4". */
export function runtimeLabel({ runtime }) {
  return `${runtime.name === "bun" ? "Bun" : "Node.js"} ${runtime.version}`;
}

/** Where and on what a run was measured, in one line. */
export function environmentLabel(run) {
  const commit = run.commit === null ? "" : ` (${run.commit.slice(0, 7)})`;
  return [
    runtimeLabel(run),
    `${run.machine.os} ${run.machine.arch}`,
    `${run.machine.cpu} (${run.machine.cores} cores)`,
    `@thainanluiz/tssuper ${run.package}${commit}`,
    `tinybench ${run.tinybench}`,
    run.date,
  ].join(" · ");
}

/**
 * Each case of `after` against the same case of `before`: the change of its
 * time per call. A case only in `after` is "new", one only in `before` is
 * "gone". Only the functions of the package are flagged (the native cases
 * are references: their changes are the runtime's or the machine's), and
 * only when the two runs are `comparable`: the same runtime and version, and
 * the same CPU model and number of cores. Otherwise a note says why not.
 */
export function compare(after, before) {
  const notes = [];
  if (after.runtime.name !== before.runtime.name) {
    notes.push(`Different runtimes (${runtimeLabel(before)} before): the changes compare two engines.`);
  } else if (after.runtime.version !== before.runtime.version) {
    notes.push(`Different versions of the runtime (${runtimeLabel(before)} before).`);
  }
  if (after.machine.cpu !== before.machine.cpu || after.machine.cores !== before.machine.cores) {
    notes.push(
      `Different CPUs (${before.machine.cpu}, ${before.machine.cores} cores, before): a CPU model alone changes some cases by more than twice.`
    );
  }
  const comparable = notes.length === 0;
  if (!comparable) notes.push("Nothing is flagged: only runs on the same CPU model and runtime are comparable.");

  const previous = new Map(before.cases.map((result) => [result.name, result]));
  const changes = after.cases.map((result) => {
    const old = previous.get(result.name);
    previous.delete(result.name);
    if (old === undefined) return { name: result.name, change: null, flag: "new" };
    const change = result.p50Ns / old.p50Ns - 1;
    // The same factor either way: 1.5 times slower, or 1.5 times faster
    const beyond = change > FLAG_ABOVE ? "slower" : change < 1 / (1 + FLAG_ABOVE) - 1 ? "faster" : null;
    return { name: result.name, change, flag: comparable && result.fn !== null ? beyond : null };
  });
  for (const name of previous.keys()) changes.push({ name, change: null, flag: "gone" });

  return { comparable, changes, notes };
}

const FLAGS = { slower: "⚠ slower", faster: "faster", new: "new", gone: "gone" };

/** The rows of the report: one per case, with its change when there is a comparison. */
function rows(run, comparison) {
  const byName = new Map(run.cases.map((result) => [result.name, result]));
  const changes = new Map((comparison?.changes ?? []).map((change) => [change.name, change]));
  const lines = run.cases.map((result) => {
    const native = result.native === null ? undefined : byName.get(result.native);
    const row = [
      result.name,
      formatNs(result.p50Ns),
      result.perElementNs === null ? "" : formatNs(result.perElementNs),
      `±${result.rmePercent.toFixed(1)}%`,
      String(result.samples),
      native === undefined ? "" : `${formatRatio(result.p50Ns / native.p50Ns)} ${native.name.split(",")[0]}`,
    ];
    if (comparison !== undefined) {
      const change = changes.get(result.name);
      row.push(
        change?.change == null ? "" : formatChange(change.change),
        change?.flag == null ? "" : FLAGS[change.flag]
      );
    }
    return row;
  });
  for (const change of comparison?.changes ?? []) {
    if (change.flag === "gone") lines.push([change.name, "", "", "", "", "", "", FLAGS.gone]);
  }
  return lines;
}

function headers(comparison) {
  const columns = ["Case", "Per call (p50)", "Per element", "rme", "Samples", "Against native"];
  return comparison === undefined ? columns : [...columns, "Change", ""];
}

/** The report as plain text, in aligned columns. */
export function textReport(run, comparison) {
  const table = [headers(comparison), ...rows(run, comparison)];
  const widths = table[0].map((_, column) => Math.max(...table.map((row) => row[column].length)));
  const lines = table.map((row) => row.map((cell, column) => cell.padEnd(widths[column])).join("  ").trimEnd());
  lines.splice(1, 0, widths.map((width) => "-".repeat(width)).join("  ").trimEnd());
  return [environmentLabel(run), "", ...lines, ...(comparison?.notes ?? []).map((note) => `\nNote: ${note}`)].join("\n");
}

/** The report in Markdown, for a job summary. */
export function markdownReport(run, comparison) {
  const escape = (cell) => cell.replace(/\|/g, "\\|");
  const table = [headers(comparison), ...rows(run, comparison)].map((row) => `| ${row.map(escape).join(" | ")} |`);
  table.splice(1, 0, `|${headers(comparison).map(() => " --- ").join("|")}|`);
  return [
    `### ${runtimeLabel(run)}`,
    "",
    environmentLabel(run),
    "",
    "Each time is the median (p50) of the samples, per call.",
    "",
    ...table,
    ...(comparison?.notes ?? []).map((note) => `\n> ${note}`),
    "",
  ].join("\n");
}
