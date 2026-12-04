/**
 * The example pages of the site, one per folder of examples
 * (examples/<module>/<function>/), made from the files themselves when the
 * site is built: docs/examples/[module]/[fn].paths.mts gives each page to
 * VitePress, and config.mts adds them to the sidebar.
 *
 * Each numbered file (01-basic.ts…) becomes a section with the description of
 * its row in the tables of examples/README.md and the file as it is. The old
 * single files (examples/math/round.ts) have no folder, so they get no page.
 * Nothing is read from the files but their code.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { DefaultTheme } from "vitepress";
import { githubSlug } from "./markdown.mts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const EXAMPLES = join(ROOT, "examples");

/** A numbered file of examples (examples/math/round/01-basic.ts is `01-basic.ts`). */
const NUMBERED = /^\d{2}-[^/]+\.ts$/;

export interface ExampleFolder {
  /** `<module>/<function>`, as in examples/README.md. */
  folder: string;
  module: string;
  fn: string;
  /** The numbered files, in order, as names (`01-basic.ts`). */
  files: string[];
}

/** The description of each file in the tables of examples/README.md, as Markdown, by its path from examples/. */
function descriptions(): Map<string, string> {
  const rows = readFileSync(join(EXAMPLES, "README.md"), "utf8").split(/\r?\n/);
  return new Map(
    rows.flatMap((row) => {
      const match = /^\|\s*\[[^\]]*\]\(([^)]+\.ts)\)\s*\|\s*(.+?)\s*\|\s*$/.exec(row);
      return match === null ? [] : [[match[1] ?? "", match[2] ?? ""] as const];
    })
  );
}

/**
 * The folders of examples that have numbered files, in the order of
 * examples/README.md: by module, then by function. A folder the README doesn't
 * list yet comes after the listed ones of its module.
 */
export function exampleFolders(): ExampleFolder[] {
  const found: ExampleFolder[] = [];
  for (const module of readdirSync(EXAMPLES, { withFileTypes: true })) {
    if (!module.isDirectory()) continue;
    for (const fn of readdirSync(join(EXAMPLES, module.name), { withFileTypes: true })) {
      if (!fn.isDirectory()) continue;
      const files = readdirSync(join(EXAMPLES, module.name, fn.name))
        .filter((file) => NUMBERED.test(file))
        .sort();
      if (files.length > 0) found.push({ folder: `${module.name}/${fn.name}`, module: module.name, fn: fn.name, files });
    }
  }

  const listed = [...descriptions().keys()].map((path) => path.split("/").slice(0, 2).join("/"));
  const position = (key: string, list: string[]) => {
    const at = list.indexOf(key);
    return at === -1 ? list.length : at;
  };
  const modules = listed.map((folder) => folder.split("/")[0] ?? "");
  return found.sort(
    (a, b) =>
      position(a.module, modules) - position(b.module, modules) ||
      position(a.folder, listed) - position(b.folder, listed) ||
      a.folder.localeCompare(b.folder)
  );
}

/** The address of the section of a file on the page of its folder. */
export function exampleFileRoute(folder: string, file: string): string {
  return `/examples/${folder}#${githubSlug(file)}`;
}

/** A fence for a block of code that holds `code`: longer than any fence in it. */
function fence(code: string): string {
  const longest = Math.max(2, ...[...code.matchAll(/^ {0,3}(`{3,})/gm)].map((match) => match[1]?.length ?? 0));
  return "`".repeat(longest + 1);
}

/** The Markdown of the page of a folder of examples. */
function examplePage({ folder, module, fn, files }: ExampleFolder, described: Map<string, string>): string {
  const sections = files.map((file) => {
    const code = readFileSync(join(EXAMPLES, folder, file), "utf8").replace(/\s+$/, "");
    const description = described.get(`${folder}/${file}`);
    const marks = fence(code);
    return [`## \`${file}\``, "", ...(description === undefined ? [] : [description, ""]), `${marks}ts`, code, marks].join("\n");
  });
  return [
    `# \`${module}.${fn}\``,
    "",
    `The examples of [\`${fn}\`](/api/${module}#${githubSlug(`${fn}()`)}), from the most basic use to the most advanced: ` +
      `the files of \`examples/${folder}/\`, which CI runs. See [how the examples are written](/examples/).`,
    "",
    ...sections.flatMap((section) => [section, ""]),
  ].join("\n");
}

/** The pages of the dynamic route docs/examples/[module]/[fn].md, as VitePress wants them. */
export function examplePaths(): { params: { module: string; fn: string }; content: string }[] {
  const described = descriptions();
  return exampleFolders().map((folder) => ({
    params: { module: folder.module, fn: folder.fn },
    content: examplePage(folder, described),
  }));
}

/** The sidebar items of the example pages: a collapsed group per module, a link per function. */
export function exampleSidebar(): DefaultTheme.SidebarItem[] {
  const groups = new Map<string, DefaultTheme.SidebarItem[]>();
  for (const { module, fn, folder } of exampleFolders()) {
    const items = groups.get(module) ?? [];
    items.push({ text: fn, link: `/examples/${folder}` });
    groups.set(module, items);
  }
  return [...groups].map(([module, items]) => ({ text: module, collapsed: true, items }));
}

/** Whether `path`, from the root of the repository, is a folder of examples with a page. */
export function isExampleFolder(path: string): boolean {
  if (!/^examples\/[^/]+\/[^/]+$/.test(path)) return false;
  const full = join(ROOT, path);
  return existsSync(full) && statSync(full).isDirectory() && readdirSync(full).some((file) => NUMBERED.test(file));
}
