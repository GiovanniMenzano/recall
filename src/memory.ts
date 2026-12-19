// The memory protocol: typed entries (remember), the journal (checkpoint) and recall by date (timeline)
import { Doc, entryDate, isOpenBullet, norm } from "./entries.js";
import { KEBAB, Kb, Page, ToolError, serialize, setFrontmatterField, today } from "./kb.js";
import { Kind, LABELS, Lang, SectionKind, sectionNames } from "./labels.js";
import { addToIndex } from "./catalog.js";
import { topicOf, topicPath } from "./layout.js";
import { findSecrets } from "./secrets.js";

export interface Options {
  lang: Lang;
}

// These kinds are the user's own word, so the model must have heard them from the user
const NEEDS_CONFIRMATION: Kind[] = ["decision", "preference", "fact", "rejected"];

function title(slug: string): string {
  return slug.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
}

function oneLine(s: string): string {
  return s.trim().replace(/\s*\n\s*/g, " ").replace(/^[-*]\s+/, "");
}

function short(s: string, n = 100): string {
  return s.length > n ? s.slice(0, n) + "..." : s;
}

function checkSecrets(text: string) {
  const found = findSecrets(text);
  if (found.length) throw new ToolError(`Refused: this looks like it contains a secret (${found.join(", ")}). Replace the value with <hidden> and save again.`);
}

export function isKnowledge(p: Page): boolean {
  return p.path.startsWith("wiki/") || p.path.startsWith("memory/");
}

// Pages whose whole body is one kind of entry, so they need no section headings
const DEDICATED: Partial<Record<Kind, string>> = {
  decision: "memory/decisions.md",
  preference: "memory/preferences.md",
  fact: "memory/profile.md",
  idea: "memory/ideas.md",
  todo: "memory/todo.md",
};

interface Target {
  rel: string;
  section: { names: string[]; title: string } | null;
  // The page holds this kind as its main list, without a heading
  top?: boolean;
  create?: () => string;
}

function memoryPage(rel: string): () => string {
  const name = rel.slice("memory/".length, -3);
  return () => serialize({ type: "memory", tags: [name], sources: [], created: today(), updated: today() }, `# ${title(name)}\n`);
}

function isDecisionsPage(rel: string): boolean {
  return rel === DEDICATED.decision || rel.endsWith("-decisions.md");
}

function resolveTarget(pages: Page[], kind: Kind, topic: string | undefined, section: string | undefined, lang: Lang): Target {
  const custom = section ? { names: [section.replace(/^#+\s*/, "").trim()], title: section.replace(/^#+\s*/, "").trim() } : null;
  const kindSection = (k: SectionKind) => ({ names: sectionNames(k, lang), title: LABELS[lang].sections[k] });
  const has = (rel: string) => pages.some((p) => p.path === rel);

  // No topic: the user's general memory, one page per kind
  if (!topic) {
    const rel = kind === "rejected" ? DEDICATED.decision! : DEDICATED[kind]!;
    const create = has(rel) ? undefined : memoryPage(rel);
    if (kind === "rejected") return { rel, section: kindSection("rejected"), create };
    return { rel, section: custom, top: !custom && kind === "decision", create };
  }

  // A topic: everything goes in its folder. Decisions, ideas and rejections go to <topic>-decisions when there is one
  const byName = (n: string) => pages.filter((p) => p.name.toLowerCase() === n && !p.path.startsWith("raw/"));
  const main = byName(topic);
  if (main.length > 1) throw new ToolError(`Several pages are called "${topic}": ${main.map((p) => p.path).join(", ")}. Rename one first.`);
  const sec = custom ?? kindSection(kind as SectionKind);
  const decisions = byName(`${topic}-decisions`)[0];
  if (decisions && ["decision", "idea", "rejected"].includes(kind)) {
    return { rel: decisions.path, section: sec, top: !custom && kind === "decision" };
  }
  if (main[0]) return { rel: main[0].path, section: sec };

  return {
    rel: topicPath(topic),
    section: sec,
    create: () => serialize({ type: "topic", tags: [topic], sources: [], created: today(), updated: today() }, `# ${title(topic)}\n`),
  };
}

// ---------- remember ----------

export interface RememberArgs {
  kind: Kind;
  text: string;
  topic?: string;
  confirmed_by_user?: boolean;
  section?: string;
  supersedes?: string;
  agent?: string;
}

export async function remember(kb: Kb, args: RememberArgs, opts: Options): Promise<string> {
  const { kind } = args;
  if (NEEDS_CONFIRMATION.includes(kind) && !args.confirmed_by_user) {
    throw new ToolError(
      `Not saved. A ${kind} must come from the user: set confirmed_by_user only if they said or confirmed it. ` +
        `If it is your suggestion or still undecided, save it with kind "idea".`,
    );
  }
  const topic = args.topic?.trim().toLowerCase();
  if (topic !== undefined && !KEBAB.test(topic)) throw new ToolError(`Invalid topic "${args.topic}": use lowercase-with-dashes, like "health" or "home-renovation".`);
  const text = oneLine(args.text);
  if (!text) throw new ToolError("The text is empty.");
  checkSecrets(text);

  const pages = await kb.pages();
  const target = resolveTarget(pages, kind, topic, args.section, opts.lang);
  const docs = new Map<string, Doc>();
  const created = new Set<string>();
  const load = (rel: string): Doc => {
    if (!docs.has(rel)) {
      const page = pages.find((p) => p.path === rel);
      if (!page) {
        if (rel !== target.rel || !target.create) throw new ToolError(`Page not found: ${rel}`);
        created.add(rel);
        docs.set(rel, new Doc(target.create()));
      } else docs.set(rel, new Doc(page.text));
    }
    return docs.get(rel)!;
  };

  const entry = `- **${today()}**: ${text}`;
  const L = LABELS[opts.lang];
  const notes: string[] = [];
  let placed = false;

  if (args.supersedes) {
    // The old entry can live on another page, for example an idea in memory/ideas.md that becomes a decision
    const scope = pages.filter(
      (p) =>
        p.path === target.rel ||
        p.path.startsWith("memory/") ||
        (topic !== undefined && (p.name === topic || topicOf(p.path) === topic)),
    );
    const hits: Array<{ rel: string; i: number }> = [];
    for (const p of scope) for (const i of new Doc(p.text).openMatches(args.supersedes)) hits.push({ rel: p.path, i });
    if (!hits.length) throw new ToolError(`No current entry contains "${args.supersedes}". Read the page and quote a piece of the old entry.`);
    if (hits.length > 1) {
      const list = hits.map((h) => `${h.rel}: ${new Doc(pages.find((p) => p.path === h.rel)!.text).lines[h.i]}`).join("\n");
      throw new ToolError(`"${args.supersedes}" matches ${hits.length} entries, quote a longer piece:\n${list}`);
    }
    const old = hits[0];
    const oldDoc = load(old.rel);
    const oldKind = old.rel === DEDICATED.idea ? "idea" : (oldDoc.sectionKindOf(old.i, opts.lang) ?? (isDecisionsPage(old.rel) ? "decision" : null));
    const note =
      kind === "decision" && oldKind === "idea" ? L.becameDecision : kind === "rejected" ? L.rejectedOn : L.superseded;
    const oldText = oldDoc.strike(old.i, `${note} ${today()}`);
    notes.push(`Struck the old entry (${note} ${today()}): ${oldText}`);

    // Same page and same section: keep the new entry right under the old one, so the history reads in order
    const sameSection =
      old.rel === target.rel &&
      (target.section ? target.section.names.some((n) => norm(oldDoc.headingOf(old.i) ?? "").includes(norm(n))) : true);
    if (sameSection) {
      oldDoc.insertAt(old.i + 1, entry);
      placed = true;
    }

    const needle = norm(args.supersedes.trim());
    const stale = pages.filter(
      (p) => p.path !== old.rel && p.path !== target.rel && isKnowledge(p) && norm(p.body).includes(needle),
    );
    if (stale.length) notes.push(`These pages still mention the old entry, update them too: ${stale.map((p) => `[[${p.name}]] (${p.path})`).join(", ")}`);
  }

  let where = target.section ? ` (section ${target.section.title})` : "";
  if (!placed) {
    const doc = load(target.rel);
    // A decisions page keeps its main list at the top, unless it already has a Decisions heading
    if (target.top && (!target.section || doc.findHeading(target.section.names) === -1)) {
      doc.insertTop(entry, kind as SectionKind, opts.lang);
      where = " (main list)";
    } else doc.insert(entry, target.section);
  }

  // shortcut: two apps saving into the same page in the same instant can lose one entry (read, change, write
  // without a lock). Add a lock file if that ever shows up in practice
  for (const [rel, doc] of docs) await kb.writeAtomic(rel, setFrontmatterField(doc.toString(), "updated", today()));
  const name = target.rel.split("/").pop()!.slice(0, -3);
  await kb.appendLog(args.agent ?? "ai", "memory", `${kind}: ${short(text)} -> [[${name}]]`);

  notes.unshift(`Saved as ${kind} in ${target.rel}${where}: ${entry}`);
  if (created.has(target.rel)) {
    await addToIndex(kb, { name, path: target.rel, type: target.rel.startsWith("memory/") ? "memory" : "topic" }, opts.lang);
    notes.push(`${target.rel} is a new page, added to index.md.`);
  }
  return notes.join("\n");
}

// ---------- checkpoint ----------

export interface CheckpointArgs {
  summary: string;
  decided?: string[];
  open?: string[];
  done?: string[];
  agent?: string;
}

export async function checkpoint(kb: Kb, args: CheckpointArgs, opts: Options): Promise<string> {
  const summary = args.summary.trim();
  if (!summary) throw new ToolError("The summary is empty.");
  const L = LABELS[opts.lang];
  const all = [summary, ...(args.decided ?? []), ...(args.open ?? [])].join("\n");
  checkSecrets(all);

  const day = today();
  const rel = `journal/${day}.md`;
  const existing = (await kb.exists(rel)) ? (await kb.load(rel)).text : `---\ntype: journal\ndate: ${day}\n---\n\n# ${day}\n`;
  const d = new Date();
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const block = [`## ${time} (${args.agent ?? "ai"})`, "", summary];
  if (args.decided?.length) block.push("", `### ${L.decided}`, ...args.decided.map((x) => `- ${oneLine(x)}`));
  if (args.open?.length) block.push("", `### ${L.open}`, ...args.open.map((x) => `- ${oneLine(x)}`));
  await kb.writeAtomic(rel, `${existing.replace(/\n*$/, "")}\n\n${block.join("\n")}\n`);

  const notes = [`Journal entry saved in ${rel}.`];

  // Close finished to-dos, one at a time, so one bad quote does not block the rest
  if (args.done?.length) {
    const pages = (await kb.pages()).filter(isKnowledge);
    for (const needle of args.done) {
      const hits: Array<{ p: Page; i: number }> = [];
      for (const p of pages) {
        const doc = new Doc(p.text);
        for (const i of doc.openMatches(needle)) {
          if (p.path === DEDICATED.todo || doc.sectionKindOf(i, opts.lang) === "todo") hits.push({ p, i });
        }
      }
      if (hits.length !== 1) {
        notes.push(`Could not mark "${needle}" as done: ${hits.length ? "it matches several to-dos, quote a longer piece" : "no open to-do contains it"}.`);
        continue;
      }
      const doc = new Doc(hits[0].p.text);
      doc.strike(hits[0].i, `${L.done} ${day}`);
      await kb.writeAtomic(hits[0].p.path, setFrontmatterField(doc.toString(), "updated", day));
      hits[0].p.text = doc.toString();
      notes.push(`Marked as done in ${hits[0].p.path}: ${needle}`);
    }
  }

  await kb.appendLog(args.agent ?? "ai", "edit", `checkpoint -> [[${day}]]`);
  // Open items in the journal cannot be ticked off, to-dos can
  if (args.open?.length) {
    notes.push(
      `Still open: ${args.open.map(oneLine).join("; ")}. Save each real task that is not a to-do yet with remember, kind "todo", ` +
        "in its topic, so it can be closed later.",
    );
  }
  notes.push(
    "Next: if the user stated preferences, decisions or facts in this session that you have not saved with remember, " +
      "list them in ONE short question and save the ones they confirm. If there is nothing new, ask nothing.",
  );
  return notes.join("\n");
}

// ---------- timeline ----------

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export async function timeline(kb: Kb, from: string, to?: string, topic?: string): Promise<string> {
  const end = to ?? today();
  if (!ISO.test(from) || !ISO.test(end)) throw new ToolError("Dates must be YYYY-MM-DD.");
  if (from > end) throw new ToolError(`"from" (${from}) is after "to" (${end}).`);
  const inRange = (d: string) => d >= from && d <= end;
  const t = topic?.trim().toLowerCase();
  const about = (s: string) => !t || norm(s).includes(norm(t));

  const pages = await kb.pages();
  // Per day: the journal first, then dated entries, then the technical log
  const days = new Map<string, Array<[number, string]>>();
  const add = (d: string, s: string, order: number) => days.set(d, [...(days.get(d) ?? []), [order, s]]);

  for (const p of pages) {
    if (p.path.startsWith("journal/") && ISO.test(p.name) && inRange(p.name)) {
      if (about(p.body)) add(p.name, `Journal (${p.path}):\n${p.body.trim().replace(/^#\s.*\n?/, "").trim()}`, 0);
    } else if (isKnowledge(p)) {
      const onTopic = !t || p.name === t || topicOf(p.path) === t;
      for (const line of p.body.split("\n")) {
        const d = entryDate(line);
        if (d && inRange(d) && (onTopic || about(line))) add(d, `[[${p.name}]] ${line.trim()}`, 1);
      }
    } else if (p.path === "log.md") {
      for (const line of p.body.split("\n")) {
        const m = /^- (\d{4}-\d{2}-\d{2}) /.exec(line);
        if (m && inRange(m[1]) && about(line)) add(m[1], `log: ${line.slice(m[0].length)}`, 2);
      }
    }
  }

  if (!days.size) return `Nothing recorded between ${from} and ${end}${t ? ` about "${t}"` : ""}.`;
  const out = [...days.keys()].sort().map((d) => `## ${d}\n${days.get(d)!.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join("\n")}`);
  let text = `Timeline ${from} to ${end}${t ? ` about "${t}"` : ""}. Struck-through entries are history.\n\n${out.join("\n\n")}`;
  if (text.length > 30000) text = text.slice(0, 30000) + "\n\n[Cut here: ask for a shorter period.]";
  return text;
}

// ---------- open entries, for orient and lint ----------

export function openEntries(pages: Page[], kind: SectionKind, lang: Lang): Array<{ page: Page; line: string }> {
  const out: Array<{ page: Page; line: string }> = [];
  for (const p of pages.filter(isKnowledge)) {
    const doc = new Doc(p.text);
    doc.lines.forEach((line, i) => {
      if (i < doc.bodyStart || !isOpenBullet(line)) return;
      // Kind headings win, so the Rejected section of memory/decisions.md is not read as decisions
      const sk = doc.sectionKindOf(i, lang);
      if (sk === kind || (sk === null && p.path === DEDICATED[kind])) out.push({ page: p, line: line.trim() });
    });
  }
  return out;
}
