// index.md is kept by Recall: every new page gets a line under the group of its type
import { Doc, norm } from "./entries.js";
import { Kb, serialize, setFrontmatterField, today } from "./kb.js";
import { INDEX_GROUPS, IndexGroup, LABELS, Lang } from "./labels.js";

function groupOf(type: unknown, rel: string): IndexGroup {
  if (rel.startsWith("memory/")) return "memory";
  return INDEX_GROUPS.includes(type as IndexGroup) && type !== "memory" ? (type as IndexGroup) : "topic";
}

// Adds [[name]] to index.md unless it is already linked there. Returns true if it changed the index
export async function addToIndex(
  kb: Kb,
  page: { name: string; path: string; type?: unknown; description?: unknown },
  lang: Lang,
): Promise<boolean> {
  const L = LABELS[lang];
  const text = (await kb.exists("index.md"))
    ? (await kb.load("index.md")).text
    : serialize({ type: "index", updated: today() }, `# ${L.index}\n`);
  const doc = new Doc(text);
  const link = `[[${page.name.toLowerCase()}]]`;
  if (doc.lines.some((l) => l.toLowerCase().includes(link))) return false;

  const group = groupOf(page.type, page.path);
  const desc = typeof page.description === "string" && page.description.trim() ? `: ${page.description.trim()}` : "";
  const entry = `- [[${page.name}]]${desc}`;

  // Hand-written headings often carry a note, like "## Projects (all personal)", so match the start
  const names = [...L.groups[group], ...LABELS.en.groups[group]].map(norm);
  const h = doc.lines.findIndex(
    (l, i) => i >= doc.bodyStart && /^##\s/.test(l) && names.some((n) => norm(l.replace(/^#+\s*/, "")).startsWith(n)),
  );
  if (h === -1) doc.insert(entry, { names: [L.groups[group][0]], title: L.groups[group][0] });
  else {
    let end = doc.lines.findIndex((l, i) => i > h && /^#{1,6}\s/.test(l));
    if (end === -1) end = doc.lines.length;
    while (end > h + 1 && doc.lines[end - 1].trim() === "") end--;
    doc.insertAt(end, entry);
  }
  await kb.writeAtomic("index.md", setFrontmatterField(doc.toString(), "updated", today()));
  return true;
}
