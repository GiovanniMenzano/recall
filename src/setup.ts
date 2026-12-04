// recall-kb setup: finds the AI apps on this computer and registers Recall in each one, so a person
// runs one command instead of editing a config file per app
import { fileURLToPath } from "node:url";
import { App, Launch, Outcome, configure, installedApps, knownApps } from "./apps.js";
import { LANG_NAMES } from "./manual.js";
import { Lang } from "./labels.js";

// How the apps will start Recall: the same Node and the same script that are running now, with full
// paths, because apps opened from the dock or the start menu often do not see the user's PATH
export function launchFor(kbFolder: string, lang: Lang): Launch {
  const script = fileURLToPath(new URL("./index.js", import.meta.url));
  return { command: process.execPath, args: [script, "--kb", kbFolder, "--lang", lang] };
}

function quote(s: string): string {
  return /[\s"]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s;
}

export interface SetupOptions {
  kbFolder: string;
  lang: Lang;
  remove?: boolean;
  dryRun?: boolean;
  apps?: App[];
}

export async function setup(o: SetupOptions): Promise<string> {
  const launch = launchFor(o.kbFolder, o.lang);
  const all = o.apps ?? knownApps();
  const found = await installedApps(all);
  const lines: string[] = [];
  const say = (s: string) => lines.push(s);

  if (o.remove) say("Removing Recall from the AI apps on this computer.");
  else say(`Memory folder: ${o.kbFolder} (pages in ${LANG_NAMES[o.lang]})`);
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
    say("Claude Desktop: double-click recall.mcpb to install Recall there.");
    say(`Claude Code: run  claude mcp add -s user recall -- ${[launch.command, ...launch.args].map(quote).join(" ")}`);
    say("");
    say("Restart the apps you use: Recall will be there the next time you open them.");
  }
  return lines.join("\n");
}
