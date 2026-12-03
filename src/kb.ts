import { promises as fs } from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";

export interface Page {
  name: string; // Basename without .md, the thing wikilinks point to
  path: string; // Relative to the KB root, always with forward slashes
  data: Record<string, unknown>;
  body: string;
  hasFrontmatter: boolean;
  frontmatterError?: string;
  links: string[]; // Wikilink targets, lowercased
  text: string;
}

// Folders we never look into
const SKIP_DIRS = new Set(["node_modules", "graphify-out", "attachments"]);

export const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Errors the model caused and can fix, sent back to it as plain text
export class ToolError extends Error {}

// Local date, not UTC: a fact saved at 00:30 belongs to the user's today
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function toPosix(p: string): string {
  return p.split(path.sep).join("/");
}

export function parseFrontmatter(text: string): {
  data: Record<string, unknown>;
  body: string;
  hasFrontmatter: boolean;
  error?: string;
} {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { data: {}, body: text, hasFrontmatter: false };
  const body = text.slice(m[0].length);
  try {
    const data = parseYaml(m[1]);
    if (data && typeof data === "object" && !Array.isArray(data)) {
      return { data: data as Record<string, unknown>, body, hasFrontmatter: true };
    }
    return { data: {}, body, hasFrontmatter: true, error: "frontmatter is not a key/value map" };
  } catch (e) {
    return { data: {}, body, hasFrontmatter: true, error: (e as Error).message.split("\n")[0] };
  }
}

export function serialize(data: Record<string, unknown>, body: string): string {
  // Simple values only, written the way humans write them: tags: [a, b]
  const fmt = (v: unknown): string => (Array.isArray(v) ? `[${v.map(fmt).join(", ")}]` : String(v));
  const yaml = Object.entries(data).map(([k, v]) => `${k}: ${fmt(v)}`).join("\n");
  return `---\n${yaml}\n---\n\n${body.replace(/^\n+/, "")}`;
}

// Edits one top-level key in place, so the rest of the frontmatter keeps the author's formatting
export function setFrontmatterField(text: string, key: string, value: string, onlyIfMissing = false): string {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return text;
  const block = m[1];
  const re = new RegExp(`^${key}:.*$`, "m");
  let next: string;
  if (re.test(block)) {
    if (onlyIfMissing) return text;
    next = block.replace(re, `${key}: ${value}`);
  } else {
    next = `${block}\n${key}: ${value}`;
  }
  return text.replace(block, () => next);
}

// Code blocks and inline code often show link syntax as an example, so skip them
export function stripCode(text: string): string {
  return text.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
}

export function extractLinks(text: string): string[] {
  const out: string[] = [];
  const re = /\[\[([^\]|#\n]+)(?:#[^\]|\n]*)?(?:\|[^\]\n]*)?\]\]/g;
  for (const m of stripCode(text).matchAll(re)) {
    const target = m[1].trim();
    // [[folder/page]] points to page
    out.push(target.split("/").pop()!.replace(/\.md$/i, "").toLowerCase());
  }
  return out;
}

export class Kb {
  constructor(public readonly root: string) {}

  abs(rel: string): string {
    return path.join(this.root, ...rel.split("/"));
  }

  // Scanning on every call is fine for a few thousand files and means we never serve stale data
  async pages(): Promise<Page[]> {
    const files: string[] = [];
    const walk = async (dir: string) => {
      for (const e of await fs.readdir(dir, { withFileTypes: true })) {
        if (e.name.startsWith(".") || SKIP_DIRS.has(e.name)) continue;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) await walk(full);
        else if (e.isFile() && e.name.toLowerCase().endsWith(".md")) files.push(full);
      }
    };
    await walk(this.root);
    return Promise.all(files.map((f) => this.load(toPosix(path.relative(this.root, f)))));
  }

  async load(rel: string): Promise<Page> {
    const text = await fs.readFile(this.abs(rel), "utf8");
    const fm = parseFrontmatter(text);
    return {
      name: path.posix.basename(rel, ".md"),
      path: rel,
      data: fm.data,
      body: fm.body,
      hasFrontmatter: fm.hasFrontmatter,
      frontmatterError: fm.error,
      links: extractLinks(fm.body),
      text,
    };
  }

  async exists(rel: string): Promise<boolean> {
    try {
      await fs.access(this.abs(rel));
      return true;
    } catch {
      return false;
    }
  }

  // Accepts a page name ("decisions"), a wikilink ("[[decisions]]") or a path ("memory/decisions.md")
  async find(ref: string, all?: Page[]): Promise<Page[]> {
    const pages = all ?? (await this.pages());
    const clean = ref.trim().replace(/^\[\[|\]\]$/g, "").replace(/\\/g, "/");
    if (clean.includes("/")) {
      const want = clean.toLowerCase().replace(/^\.\//, "");
      const withExt = want.endsWith(".md") ? want : `${want}.md`;
      return pages.filter((p) => p.path.toLowerCase() === withExt);
    }
    const name = clean.replace(/\.md$/i, "").toLowerCase();
    return pages.filter((p) => p.name.toLowerCase() === name);
  }

  backlinks(name: string, pages: Page[]): Page[] {
    const n = name.toLowerCase();
    // The log mentions everything, it's history and not a dependency
    return pages.filter((p) => p.name.toLowerCase() !== n && p.path !== "log.md" && p.links.includes(n));
  }

  // Write to a temp file and rename, so a crash never leaves half a page
  async writeAtomic(rel: string, content: string): Promise<void> {
    const target = this.abs(rel);
    await fs.mkdir(path.dirname(target), { recursive: true });
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, content, "utf8");
    await fs.rename(tmp, target);
  }

  async appendLog(agent: string, kind: string, description: string): Promise<void> {
    const line = `- ${today()} [${agent}] ${kind}: ${description.replace(/\s*\n\s*/g, " ")}\n`;
    const logPath = this.abs("log.md");
    let prefix = "";
    try {
      const current = await fs.readFile(logPath, "utf8");
      if (current.length && !current.endsWith("\n")) prefix = "\n";
    } catch {
      // No log yet, appendFile creates it
    }
    await fs.appendFile(logPath, prefix + line, "utf8");
  }
}
