// recall-kb setup: finds the AI apps on this computer and registers Recall in each one, so a person
// runs one command instead of editing a config file per app
import path from "node:path";
import { fileURLToPath } from "node:url";
import { App, Launch, Outcome, configure, installedApps, knownApps } from "./apps.js";
import { LANG_NAMES } from "./manual.js";
import { Lang } from "./labels.js";
import { saveSettings, settingsFile } from "./settings.js";

function scriptPath(): string | null {
  try {
    return fileURLToPath(new URL("./index.js", import.meta.url));
  } catch {
    return null;
  }
}

// How the apps will start Recall: this same program, with full paths, because apps opened from the
// dock or the start menu often do not see the user's PATH. No folder and no language: those come
// from the settings file, so they can change without touching every app again
export function selfLaunch(): Launch {
  const script = scriptPath();
  const isNode = /^node(js)?(\.exe)?$/i.test(path.basename(process.execPath));
  // In the single-file build there is no script: the executable is Recall itself
  return script && isNode ? { command: process.execPath, args: [script] } : { command: process.execPath, args: [] };
}

// Quotes a command-line argument that has spaces or quotes in it
export function quote(s: string): string {
  return /[\s"]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s;
}

export interface SetupOptions {
  kbFolder: string;
  lang: Lang;
  remove?: boolean;
  dryRun?: boolean;
  apps?: App[];
  settingsFile?: string;
}

export async function setup(o: SetupOptions): Promise<string> {
  const launch = selfLaunch();
  const all = o.apps ?? knownApps();
  const found = await installedApps(all);
  const file = o.settingsFile ?? settingsFile();
  const lines: string[] = [];
  const say = (s: string) => lines.push(s);

  if (o.remove) say("Removing Recall from the AI apps on this computer.");
  else {
    if (!o.dryRun) await saveSettings({ kb: o.kbFolder, lang: o.lang }, file);
    say(`Memory folder: ${o.kbFolder} (pages in ${LANG_NAMES[o.lang]})`);
    say(`${o.dryRun ? "Would be saved" : "Saved"} in ${file}: every app reads it from there.`);
  }
  say("");

  const label: Record<Outcome, string> = { added: "connected", updated: "connected (updated)", removed: "removed", absent: "nothing to remove" };
  for (const app of found) {
    if (o.dryRun) {
      say(`  ${app.name}: would ${o.remove ? "remove Recall from" : "connect Recall in"} ${app.file}`);
      continue;
    }
    try {
      say(`  ${app.name}: ${label[await configure(app, o.remove ? null : launch)]}`);
    } catch (e) {
      say(`  ${app.name}: skipped. ${(e as Error).message}`);
    }
  }
  if (!found.length) say("  No supported AI app found on this computer.");

  const missing = all.filter((a) => !found.includes(a)).map((a) => a.name);
  if (missing.length) say(`  Not found: ${missing.join(", ")}`);

  say("");
  if (o.remove) {
    say("Claude Desktop: remove Recall from Settings, Extensions. Claude Code: run  claude mcp remove -s user recall");
    say("Your memory folder was not touched.");
  } else {
    say("Claude Desktop: install recall.mcpb from Settings, Extensions.");
    say(`Claude Code: run  claude mcp add -s user recall -- ${[launch.command, ...launch.args].map(quote).join(" ")}`);
    say("");
    say("Restart the apps you use: Recall will be there the next time you open them.");
  }
  return lines.join("\n");
}
