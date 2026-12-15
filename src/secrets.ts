// Patterns for things that must never end up in a knowledge base.
// Kept specific on purpose: a noisy detector gets ignored.
import { createHash } from "node:crypto";

const GENERIC = "password or key assignment";
const PATTERNS: Array<[string, RegExp]> = [
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["GitHub token", /\b(gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/],
  ["Anthropic API key", /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ["OpenAI API key", /\bsk-(proj-)?[A-Za-z0-9]{32,}\b/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["Slack token", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  [GENERIC, /\b(password|passwd|pwd|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*["']?([^\s"'`]{8,})/i],
];

// Docs and code are full of "api_key=<YOUR_KEY>" and "password: process.env.X": those are not secrets
const PLACEHOLDER = /^(<|\$\{|\[|process\.env|os\.environ|x{6,})|\(|your|example|sample|dummy|redacted|changeme|password|secret|^[a-z_$][\w$]*(\.[\w$]+)+$/i;

// Where each secret is, plus a short hash so a person can mark one match as "not a secret"
// without the text itself ever being stored
export function secretMatches(text: string): Array<{ label: string; line: number; hash: string }> {
  const out: Array<{ label: string; line: number; hash: string }> = [];
  text.split("\n").forEach((l, i) => {
    for (const [label, re] of PATTERNS) {
      // Every match on the line, not just the first: a placeholder must not hide a real value after it
      const m = [...l.matchAll(new RegExp(re.source, re.flags + "g"))].find((x) => label !== GENERIC || !PLACEHOLDER.test(x[2]));
      if (!m) continue;
      out.push({ label, line: i + 1, hash: createHash("sha256").update(m[0]).digest("hex").slice(0, 4) });
    }
  });
  return out;
}

export function findSecrets(text: string): string[] {
  return [...new Set(secretMatches(text).map((m) => m.label))];
}
