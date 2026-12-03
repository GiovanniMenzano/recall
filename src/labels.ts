// The few words Recall writes into pages by itself. Everything else is written by the model, in the user's language.
export type Lang = "en" | "it";

export const LANGS: Lang[] = ["en", "it"];

export type Kind = "decision" | "preference" | "fact" | "idea" | "rejected" | "todo";
export type SectionKind = "decision" | "idea" | "rejected" | "todo";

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
}

export const LABELS: Record<Lang, Labels> = {
  en: {
    sections: { decision: "Decisions", idea: "Ideas", rejected: "Rejected", todo: "To do" },
    aliases: { decision: [], idea: ["Proposals"], rejected: ["Rejected ideas"], todo: ["Open", "Todo", "To-do"] },
    superseded: "superseded on",
    becameDecision: "became a decision on",
    rejectedOn: "rejected on",
    done: "done on",
    decided: "Decided",
    open: "Open",
  },
  it: {
    sections: { decision: "Decisioni", idea: "Idee", rejected: "Scartati", todo: "Da fare" },
    aliases: { decision: [], idea: ["Proposte"], rejected: ["Rifiutati", "Scartate"], todo: ["Aperti", "Aperto"] },
    superseded: "sostituito il",
    becameDecision: "diventata decisione il",
    rejectedOn: "scartata il",
    done: "fatto il",
    decided: "Deciso",
    open: "Aperto",
  },
};

export function parseLang(v: string | undefined): Lang {
  return LANGS.includes(v as Lang) ? (v as Lang) : "en";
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
  for (const k of ["decision", "idea", "rejected", "todo"] as SectionKind[]) {
    if (sectionNames(k, lang).some((n) => norm(n) === h)) return k;
  }
  return null;
}
