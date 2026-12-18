// What the dashboard shows about the memory: the graph, the numbers, what changed and what needs care.
// Plain data, read fresh from the files on every call
import { Doc, isOpenBullet } from "./entries.js";
import { Kb, Page } from "./kb.js";
import { TOP_FILES, topicOf } from "./layout.js";
import { Options, isKnowledge, openEntries } from "./memory.js";
import { Issue, lintIssues } from "./tools.js";

export type PageKind = "memory" | "wiki" | "journal" | "raw" | "other";
export interface Node { id: string; name: string; title: string; kind: PageKind; topic?: string; updated?: string; links: number }
export interface Change { date: string; agent: string; action: string; page?: string }
export interface Overview {
  nodes: Node[];
  edges: Array<[string, string]>;
  counts: { pages: number; decisions: number; ideas: number; todos: number };
  topics: Array<{ name: string; title: string; page?: string; pages: number }>;
  recent: Change[];
  problems: Issue[];
  last?: string;
}
export interface PageInfo {
  path: string; name: string; title: string; kind: PageKind; type?: string; created?: string; updated?: string;
  out: string[]; in: string[]; excerpt: string;
  // Titles of the linked pages, also of those the graph leaves out
  names: Record<string, string>;
}

const LOG_LINE = /^- (\d{4}-\d{2}-\d{2}) \[([^\]]+)\] ([^:]+): .*?(?:-> \[\[([^\]]+)\]\])?$/;

function kindOf(rel: string): PageKind {
  const top = rel.split("/")[0];
  return top === "memory" || top === "wiki" || top === "journal" || top === "raw" ? top : "other";
}

// The index links to everything and the log is history: as nodes they would only hide the real shape.
// The other top files are rules for the AIs, not memory
export function inGraph(p: Page): boolean {
  return !TOP_FILES.includes(p.path);
}

// Link and emphasis marks out of a line: [[page|text]] reads as text, **word** as word; twice for **`nested`** marks
function plain(s: string): string {
  return s.replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, "$1").replace(/\[\[([^\]]+)\]\]/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|\*|`)(.+?)\1/g, "$2").replace(/(\*\*|__|\*|`)(.+?)\1/g, "$2").replace(/\s+/g, " ").trim();
}

// What a person reads instead of the file name: the title field, else the first heading, else the
// file name made readable, for pages written by hand without either
export function titleOf(p: Page): string {
  const t = (typeof p.data.title === "string" && plain(p.data.title)) || plain(/^#\s+(.+)$/m.exec(p.body)?.[1] ?? "");
  if (t) return t;
  const r = p.name.replace(/^\d{4}-\d{2}-\d{2}-/, "").replace(/--/g, " / ").replace(/-/g, " ").trim();
  return r ? r[0].toUpperCase() + r.slice(1) : p.name;
}

function str(v: unknown): string | undefined {
  return v === undefined || v === null ? undefined : String(v);
}

// Name to path; with two pages of the same name the first one wins, lint reports the twin
function byName(pages: Page[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const p of pages) if (!m.has(p.name.toLowerCase())) m.set(p.name.toLowerCase(), p.path);
  return m;
}

// Decisions on <topic>-decisions pages sit under the page title, with no Decisions heading
// Decisions also live in topic decision pages, without a heading
function decisions(pages: Page[], opts: Options): Array<{ page: Page; line: string }> {
  const out = openEntries(pages, "decision", opts.lang);
  for (const p of pages.filter((p) => isKnowledge(p) && p.name.endsWith("-decisions") && p.path !== "memory/decisions.md")) {
    const doc = new Doc(p.text);
    doc.lines.forEach((line, i) => {
      if (i >= doc.bodyStart && isOpenBullet(line) && doc.sectionKindOf(i, opts.lang) === null) out.push({ page: p, line: line.trim() });
    });
  }
  return out;
}

export type EntryKind = "decision" | "idea" | "todo";
export interface EntryGroup { path: string; title: string; items: Array<{ date?: string; text: string }> }

// The open entries of one kind, by page (fullest first), newest first, as plain text
export async function entries(kb: Kb, kind: EntryKind, opts: Options): Promise<EntryGroup[]> {
  const pages = await kb.pages();
  const found = kind === "decision" ? decisions(pages, opts) : openEntries(pages, kind, opts.lang);
  const groups = new Map<string, EntryGroup>();
  for (const { page, line } of found) {
    const m = /^[-*]\s+\*\*(\d{4}-\d{2}-\d{2})\*\*:?\s*(.*)$/.exec(line);
    const g = groups.get(page.path) ?? { path: page.path, title: titleOf(page), items: [] };
    g.items.unshift(m ? { date: m[1], text: plain(m[2]) } : { text: plain(line.replace(/^[-*]\s+/, "")) });
    groups.set(page.path, g);
  }
  return [...groups.values()].sort((a, b) => b.items.length - a.items.length || a.title.localeCompare(b.title));
}

export async function overview(kb: Kb, opts: Options): Promise<Overview> {
  const pages = await kb.pages();
  const graph = pages.filter(inGraph);
  const ids = new Set(graph.map((p) => p.path));
  const names = byName(pages);

  const seen = new Set<string>();
  const edges: Array<[string, string]> = [];
  for (const p of graph) {
    for (const l of p.links) {
      const to = names.get(l);
      const key = `${p.path}\n${to}`;
      if (!to || to === p.path || !ids.has(to) || seen.has(key)) continue;
      seen.add(key);
      edges.push([p.path, to]);
    }
  }
  const degree = new Map<string, number>();
  for (const [a, b] of edges) for (const x of [a, b]) degree.set(x, (degree.get(x) ?? 0) + 1);

  const nodes: Node[] = graph.map((p) => ({
    id: p.path,
    name: p.name,
    title: titleOf(p),
    kind: kindOf(p.path),
    topic: topicOf(p.path) ?? undefined,
    updated: str(p.data.updated),
    links: degree.get(p.path) ?? 0,
  }));

  const topicCount = new Map<string, number>();
  for (const n of nodes) if (n.topic) topicCount.set(n.topic, (topicCount.get(n.topic) ?? 0) + 1);
  const topics = [...topicCount].map(([name, n]) => {
    const main = nodes.find((x) => x.id === `wiki/${name}/${name}.md`);
    return { name, title: main?.title ?? name, page: main?.id, pages: n };
  }).sort((a, b) => b.pages - a.pages || a.title.localeCompare(b.title));

  // The log grows at the end, so the newest lines are the last ones
  const log = pages.find((p) => p.path === "log.md")?.text ?? "";
  const all: Change[] = [];
  for (const line of log.split("\n").reverse()) {
    const m = LOG_LINE.exec(line.trim());
    if (!m) continue;
    const c: Change = { date: m[1], agent: m[2], action: m[3].trim() };
    const page = m[4] && names.get(m[4].toLowerCase());
    if (page) c.page = page;
    all.push(c);
  }
  const last = all.find((c) => c.page && ids.has(c.page) && kindOf(c.page) !== "journal")?.page
    ?? [...nodes].filter((n) => n.updated && n.kind !== "journal").sort((a, b) => b.updated!.localeCompare(a.updated!))[0]?.id;

  return {
    nodes,
    edges,
    counts: {
      pages: nodes.length,
      decisions: decisions(pages, opts).length,
      ideas: openEntries(pages, "idea", opts.lang).length,
      todos: openEntries(pages, "todo", opts.lang).length,
    },
    topics,
    recent: all.slice(0, 20),
    // shortcut: pages are read twice per overview, share them if it shows up at a few thousand pages
    problems: (await lintIssues(kb, opts)).issues,
    last,
  };
}

export async function pageInfo(kb: Kb, rel: string): Promise<PageInfo | null> {
  const pages = await kb.pages();
  const p = pages.find((x) => x.path === rel);
  if (!p) return null;
  const names = byName(pages);
  const titles = new Map(pages.map((x) => [x.path, titleOf(x)]));
  const out = [...new Set(p.links.map((l) => names.get(l)).filter((x): x is string => !!x && x !== p.path))];
  const inbound = kb.backlinks(p.name, pages).map((b) => b.path);
  // Plain text a person reads: no headings, no struck-out entries, links shown by their page title
  const text = p.body.split("\n")
    .filter((l) => !/^#{1,6}\s/.test(l) && !/^\s*[-*]\s+~~/.test(l))
    .map((l) => plain(l.replace(/\[\[([^\]|#]+)(#[^\]|]*)?\]\]/g, (m, n: string) => titles.get(names.get(n.trim().toLowerCase()) ?? "") ?? n)))
    .join("\n").replace(/\n{3,}/g, "\n\n").trim();
  const excerpt = text.length <= 400 ? text : text.slice(0, text.lastIndexOf(" ", 400)).trimEnd() + "\u2026";
  return {
    path: p.path,
    name: p.name,
    title: titleOf(p),
    kind: kindOf(p.path),
    type: str(p.data.type),
    created: str(p.data.created),
    updated: str(p.data.updated),
    out,
    in: inbound,
    excerpt,
    names: Object.fromEntries([...out, ...inbound].map((x) => [x, titles.get(x)!])),
  };
}
