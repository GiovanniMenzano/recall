// The standard layout of a Recall knowledge base, as described in docs/kb-format.md
import path from "node:path";

export const FORMAT_VERSION = 1;

export const TOP_FILES = ["index.md", "log.md", "README.md", "AGENTS.md", "CLAUDE.md", "GEMINI.md"];
export const TOP_DIRS = ["raw", "wiki", "memory", "journal", "attachments"];

// The only pages memory/ holds; everything else belongs to a topic
export const MEMORY_PAGES = ["profile", "preferences", "decisions", "ideas", "todo"];

export const WIKI_TYPES = ["topic", "project", "person", "tool", "concept", "synthesis"];

export function topicPath(topic: string): string {
  return `wiki/${topic}/${topic}.md`;
}

// "wiki/home/home-decisions.md" -> "home". Null when the page is not where the format wants it
export function topicOf(rel: string): string | null {
  const parts = rel.split("/");
  if (parts.length !== 3 || parts[0] !== "wiki") return null;
  const [, folder, file] = parts;
  const name = path.posix.basename(file, ".md");
  return name === folder || name.startsWith(`${folder}-`) ? folder : null;
}

export function isMemoryPage(rel: string): boolean {
  const parts = rel.split("/");
  return parts.length === 2 && parts[0] === "memory" && MEMORY_PAGES.includes(path.posix.basename(parts[1], ".md"));
}

// Top-level files and folders the format does not know, hidden ones excluded
export function foreignEntries(files: string[]): string[] {
  const out = new Set<string>();
  for (const f of files) {
    const [first, ...rest] = f.split("/");
    if (first.startsWith(".")) continue;
    if (rest.length ? !TOP_DIRS.includes(first) : !TOP_FILES.includes(first)) out.add(rest.length ? `${first}/` : first);
  }
  return [...out].sort();
}
