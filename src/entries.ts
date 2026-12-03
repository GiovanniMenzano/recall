// Line-level helpers for dated entries: "- **2026-12-03**: text"
import { Lang, SectionKind, kindOfHeading } from "./labels.js";

const BULLET = /^(\s*[-*] )(.*)$/;
const STRUCK = /^\s*[-*] ~~/;
const HEADING = /^#{1,6}\s/;
const DATE = /^\s*[-*] (?:~~)?\*\*(\d{4}-\d{2}-\d{2})\*\*/;

export function norm(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export class Doc {
  lines: string[];
  bodyStart: number;

  constructor(text: string) {
    this.lines = text.replace(/\r\n/g, "\n").split("\n");
    this.bodyStart = this.lines[0] === "---" ? this.lines.indexOf("---", 1) + 1 : 0;
  }

  toString(): string {
    return this.lines.join("\n").replace(/\n*$/, "\n");
  }

  findHeading(names: string[]): number {
    const want = names.map((n) => norm(n.trim()));
    return this.lines.findIndex((l, i) => i >= this.bodyStart && /^#{2,6}\s/.test(l) && want.includes(norm(l.replace(/^#+\s*/, "").trim())));
  }

  // The heading a line lives under, or null at the top of the page
  headingOf(i: number): string | null {
    for (let j = i - 1; j >= this.bodyStart; j--) if (HEADING.test(this.lines[j])) return this.lines[j];
    return null;
  }

  sectionKindOf(i: number, lang: Lang): SectionKind | null {
    const h = this.headingOf(i);
    return h ? kindOfHeading(h, lang) : null;
  }

  // Puts the entry at the end of a section (created if missing), or at the end of the page
  insert(entry: string, section: { names: string[]; title: string } | null): number {
    let at: number;
    if (section) {
      const h = this.findHeading(section.names);
      if (h === -1) {
        this.trimEnd();
        this.lines.push("", `## ${section.title}`);
        at = this.lines.length;
      } else {
        let end = this.lines.findIndex((l, i) => i > h && HEADING.test(l));
        if (end === -1) end = this.lines.length;
        while (end > h + 1 && this.lines[end - 1].trim() === "") end--;
        at = end;
      }
    } else {
      this.trimEnd();
      at = this.lines.length;
    }
    return this.insertAt(at, entry);
  }

  // For pages that hold one kind of entry, like memory/decisions.md or <topic>-decisions.md: the main list
  // has no heading of its own, so the entry goes before the first section of another kind
  insertTop(entry: string, kind: SectionKind, lang: Lang): number {
    const h = this.lines.findIndex((l, i) => i >= this.bodyStart && /^#{2,6}\s/.test(l) && ![null, kind].includes(kindOfHeading(l, lang)));
    if (h === -1) return this.insert(entry, null);
    let at = h;
    while (at > this.bodyStart && this.lines[at - 1].trim() === "") at--;
    // Keep a blank line before the next heading
    if (at === h) this.lines.splice(at, 0, "");
    return this.insertAt(at, entry);
  }

  insertAt(at: number, entry: string): number {
    // Markdown wants a blank line between a heading and a list
    if (HEADING.test(this.lines[at - 1] ?? "")) this.lines.splice(at++, 0, "");
    this.lines.splice(at, 0, entry);
    return at;
  }

  // Current (not struck) bullet lines that contain the needle
  openMatches(needle: string): number[] {
    const n = norm(needle.trim());
    const out: number[] = [];
    this.lines.forEach((l, i) => {
      if (i >= this.bodyStart && BULLET.test(l) && !STRUCK.test(l) && norm(l).includes(n)) out.push(i);
    });
    return out;
  }

  strike(i: number, note: string): string {
    const [, indent, rest] = BULLET.exec(this.lines[i])!;
    this.lines[i] = `${indent}~~${rest}~~ *(${note})*`;
    return rest;
  }

  private trimEnd() {
    while (this.lines.length && this.lines[this.lines.length - 1] === "") this.lines.pop();
  }
}

export function isOpenBullet(line: string): boolean {
  return BULLET.test(line) && !STRUCK.test(line);
}

export function entryDate(line: string): string | null {
  return DATE.exec(line)?.[1] ?? null;
}
