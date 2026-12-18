#!/usr/bin/env node
import { promises as fs } from "node:fs";
import path from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { VERSION, createServer } from "./server.js";
import { LANGS, parseLang, systemLang } from "./labels.js";
import { Kb } from "./kb.js";
import { applyMigration, describePlan, planMigration } from "./migrate.js";
import { ensureBaseFiles, initIfEmpty } from "./templates.js";
import { setup } from "./setup.js";
import { DEFAULT_FOLDER, DEFAULT_PORT, loadSettings, settingsFile } from "./settings.js";
import { HOST, startHttp } from "./http.js";
import { installedExe, installedIsNewer, isSea, openDashboard, runAndWait, selfInstall } from "./install.js";
import { selfLaunch } from "./setup.js";

const USAGE = `Usage:
  recall-kb                                       for the AI apps: serve the memory over MCP (stdio).
                                                  Started by a person (double-click), it opens the dashboard
  recall-kb serve                                 always serve over stdio
  recall-kb dashboard [--no-browser]              open the dashboard in the browser (or just print its address)
  recall-kb --http [--port <n>]                   serve it on http://${HOST}:<port>/mcp instead
  recall-kb setup [--kb <folder>] [--lang ${LANGS.join("|")}] [--dry-run]   choose the memory folder and connect the AI apps
  recall-kb setup --remove                        disconnect the apps again (the memory stays)
  recall-kb migrate [--kb <folder>] [--apply]     bring a knowledge base to the standard layout
  recall-kb --version
The folder and the language come from --kb and --lang, then RECALL_KB and RECALL_LANG, then the
settings file that setup writes (${settingsFile()}), then ${DEFAULT_FOLDER} and
the computer's language.`;

// Empty values and unexpanded placeholders (an optional field left blank in an installer) count as absent
function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  const v = i !== -1 ? process.argv[i + 1] : undefined;
  return v && v.trim() && !v.startsWith("--") && !v.startsWith("${") ? v : undefined;
}

async function ensureFolder(folder: string): Promise<string> {
  const root = path.resolve(folder);
  const stat = await fs.stat(root).catch(() => null);
  if (stat && !stat.isDirectory()) {
    console.error(`Not a folder: ${root}`);
    process.exit(1);
  }
  // A folder that does not exist yet is where the user wants a new memory
  if (!stat) await fs.mkdir(root, { recursive: true });
  return root;
}

async function main() {
  if (process.argv.includes("--version")) {
    console.log(VERSION);
    return;
  }
  if (process.argv.includes("--help")) {
    console.log(USAGE);
    return;
  }

  const settings = await loadSettings();
  const folder = path.resolve(arg("kb") ?? process.env.RECALL_KB ?? settings.kb ?? DEFAULT_FOLDER);
  // Language of the few labels and base files Recall writes; the model writes everything else
  const lang = parseLang(arg("lang") ?? process.env.RECALL_LANG ?? settings.lang ?? systemLang());
  const command = process.argv[2];

  if (command === "setup") {
    const remove = process.argv.includes("--remove");
    const dryRun = process.argv.includes("--dry-run");
    if (!remove && !dryRun) await initIfEmpty(new Kb(await ensureFolder(folder)), lang);
    console.log(await setup({ kbFolder: folder, lang, remove, dryRun }));
    return;
  }

  // A person started Recall, not an app: there is a terminal on both ends instead of pipes
  const byPerson = command === undefined && process.stdin.isTTY && process.stdout.isTTY;
  if (command === "dashboard" || byPerson) {
    // A newer Recall is already installed: open that one, in this same window
    if (isSea() && (await installedIsNewer())) return runAndWait(installedExe(), process.argv.slice(2));
    const launch = isSea() ? { command: await selfInstall(), args: [] } : selfLaunch();
    await openDashboard(launch, !process.argv.includes("--no-browser"), process.argv.includes("--resume"));
    return;
  }

  if (command === "migrate") {
    const kb = new Kb(await ensureFolder(folder));
    const plan = await planMigration(kb);
    console.log(describePlan(plan));
    if (!process.argv.includes("--apply")) {
      console.log("\nNothing changed yet. Run again with --apply to move the pages and add the missing base files.");
      return;
    }
    await applyMigration(kb, plan);
    const created = await ensureBaseFiles(kb, lang);
    console.log(`\nDone: ${plan.moves.length} pages moved${created.length ? `, created ${created.join(", ")}` : ""}. Links keep working, they point to page names.`);
    return;
  }

  const root = await ensureFolder(folder);
  if (await initIfEmpty(new Kb(root), lang)) console.error(`Recall: new memory created in ${root}`);

  if (process.argv.includes("--http")) {
    const port = Number(arg("port") ?? settings.port ?? DEFAULT_PORT);
    await startHttp(root, { lang }, port);
    console.error(`Recall ${VERSION} serving ${root} on http://${HOST}:${port}/mcp`);
    return;
  }

  // stdout belongs to the MCP protocol, so anything for humans goes to stderr
  const server = createServer(root, { lang });
  await server.connect(new StdioServerTransport());
  console.error(`Recall ${VERSION} serving ${root}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
