// Brings an older or hand-made knowledge base to the standard layout. Moves only what has one obvious
// place, and lists the rest for a human (or the model) to decide
import path from "node:path";
import { Kb } from "./kb.js";
import { FORMAT_VERSION, TOP_FILES, foreignEntries, isMemoryPage, topicOf } from "./layout.js";

export interface MigrationPlan {
  moves: Array<{ from: string; to: string }>;
  notes: string[];
}

// The topic folder a misplaced wiki page belongs to: the closest parent folder whose name starts its
// name (wiki/projects/site/site-decisions.md -> site), otherwise a folder of its own
function targetOf(rel: string): string {
  const parts = rel.split("/").slice(1, -1);
  const name = path.posix.basename(rel, ".md");
  for (let i = parts.length - 1; i >= 0; i--) {
    if (name === parts[i] || name.startsWith(`${parts[i]}-`)) return `wiki/${parts[i]}/${name}.md`;
  }
  return `wiki/${name}/${name}.md`;
}

export async function planMigration(kb: Kb): Promise<MigrationPlan> {
  const files = await kb.files();
  const plan: MigrationPlan = { moves: [], notes: [] };
  const taken = new Set(files);

  for (const f of files.filter((f) => f.startsWith("wiki/"))) {
    if (!f.endsWith(".md")) {
      if (!f.endsWith("/.gitkeep") && f !== "wiki/.gitkeep") plan.notes.push(`${f}: not a page, move it to attachments/`);
      continue;
    }
    if (topicOf(f)) continue;
    const to = targetOf(f);
    if (taken.has(to)) {
      plan.notes.push(`${f}: should move to ${to}, which already exists. Merge the two by hand`);
      continue;
    }
    taken.add(to);
    plan.moves.push({ from: f, to });
  }

  for (const f of files.filter((f) => f.startsWith("memory/") && f.endsWith(".md") && !isMemoryPage(f))) {
    plan.notes.push(`${f}: memory/ holds only profile, preferences, decisions, ideas and todo. Merge it into one of them, or move it into a topic`);
  }
  for (const f of foreignEntries(files)) plan.notes.push(`${f}: not part of the format. Move it into a topic, or keep it on purpose`);
  for (const f of TOP_FILES.filter((f) => !files.includes(f))) plan.notes.push(`${f} is missing`);
  return plan;
}

export async function applyMigration(kb: Kb, plan: MigrationPlan): Promise<void> {
  for (const m of plan.moves) await kb.storage.move(m.from, m.to);
  // Placeholder files of folders that are now empty, like wiki/people/.gitkeep
  const files = await kb.files();
  for (const f of files.filter((f) => f.startsWith("wiki/") && f.endsWith("/.gitkeep"))) {
    const dir = f.slice(0, -".gitkeep".length);
    if (!files.some((g) => g !== f && g.startsWith(dir))) await kb.storage.remove(f);
  }
  if (plan.moves.length) await kb.appendLog("recall", "edit", `migrated to format ${FORMAT_VERSION}: ${plan.moves.length} pages moved into topic folders`);
}

export function describePlan(plan: MigrationPlan): string {
  const out: string[] = [];
  out.push(plan.moves.length ? `Pages to move (${plan.moves.length}):` : "No pages to move.");
  for (const m of plan.moves) out.push(`  ${m.from} -> ${m.to}`);
  if (plan.notes.length) {
    out.push("", `To decide by hand (${plan.notes.length}):`);
    for (const n of plan.notes) out.push(`  ${n}`);
  }
  return out.join("\n");
}
