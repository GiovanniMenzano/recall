// The few words Recall writes into pages by itself. Everything else is written by the model, in the user's language.
export type Lang = "en" | "it";

export const LANGS: Lang[] = ["en", "it"];

export type Kind = "decision" | "preference" | "fact" | "idea" | "rejected" | "todo";
export type SectionKind = "decision" | "idea" | "rejected" | "todo" | "fact" | "preference";
export const SECTION_KINDS: SectionKind[] = ["decision", "idea", "rejected", "todo", "fact", "preference"];

// Groups of index.md, one per page type
export type IndexGroup = "memory" | "topic" | "project" | "person" | "tool" | "concept" | "synthesis";
export const INDEX_GROUPS: IndexGroup[] = ["memory", "topic", "project", "person", "tool", "concept", "synthesis"];

interface Labels {
  sections: Record<SectionKind, string>;
  // Older or hand-written headings that mean the same thing
  aliases: Record<SectionKind, string[]>;
  superseded: string;
  becameDecision: string;
  rejectedOn: string;
  done: string;
  decided: string;
  open: string;
  index: string;
  groups: Record<IndexGroup, string[]>;
}

export const LABELS: Record<Lang, Labels> = {
  en: {
    sections: { decision: "Decisions", idea: "Ideas", rejected: "Rejected", todo: "To do", fact: "Facts", preference: "Preferences" },
    aliases: { decision: [], idea: ["Proposals"], rejected: ["Rejected ideas"], todo: ["Open", "Todo", "To-do"], fact: [], preference: [] },
    superseded: "superseded on",
    becameDecision: "became a decision on",
    rejectedOn: "rejected on",
    done: "done on",
    decided: "Decided",
    open: "Open",
    index: "Index",
    groups: {
      memory: ["Memory"],
      topic: ["Topics"],
      project: ["Projects"],
      person: ["People"],
      tool: ["Tools"],
      concept: ["Concepts"],
      synthesis: ["Summaries"],
    },
  },
  it: {
    sections: { decision: "Decisioni", idea: "Idee", rejected: "Scartati", todo: "Da fare", fact: "Fatti", preference: "Preferenze" },
    aliases: { decision: [], idea: ["Proposte"], rejected: ["Rifiutati", "Scartate"], todo: ["Aperti", "Aperto"], fact: [], preference: [] },
    superseded: "sostituito il",
    becameDecision: "diventata decisione il",
    rejectedOn: "scartata il",
    done: "fatto il",
    decided: "Deciso",
    open: "Aperto",
    index: "Indice",
    groups: {
      memory: ["Memoria"],
      topic: ["Argomenti"],
      project: ["Progetti"],
      person: ["Persone"],
      tool: ["Strumenti", "Tool"],
      concept: ["Concetti"],
      synthesis: ["Sintesi"],
    },
  },
};

export function parseLang(v: string | undefined): Lang {
  const code = (v ?? "").toLowerCase().slice(0, 2);
  return LANGS.includes(code as Lang) ? (code as Lang) : "en";
}

// The language of the computer, so nobody has to pick one: "it-IT" gives Italian, anything we lack gives English
export function systemLang(): Lang {
  return parseLang(Intl.DateTimeFormat().resolvedOptions().locale);
}

function norm(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

// English headings always work, so a KB can switch language without breaking
export function sectionNames(kind: SectionKind, lang: Lang): string[] {
  const out = new Set<string>();
  for (const l of [lang, "en" as Lang]) {
    out.add(LABELS[l].sections[kind]);
    for (const a of LABELS[l].aliases[kind]) out.add(a);
  }
  return [...out];
}

export function kindOfHeading(heading: string, lang: Lang): SectionKind | null {
  const h = norm(heading.replace(/^#+\s*/, ""));
  for (const k of SECTION_KINDS) {
    if (sectionNames(k, lang).some((n) => norm(n) === h)) return k;
  }
  return null;
}
