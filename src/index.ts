#!/usr/bin/env node
import { promises as fs } from "node:fs";
import path from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { VERSION, createServer } from "./server.js";
import { LANGS, parseLang } from "./labels.js";
import { Kb } from "./kb.js";
import { applyMigration, describePlan, planMigration } from "./migrate.js";

const USAGE = `Usage:
  recall-kb --kb <folder> [--lang ${LANGS.join("|")}]     serve the memory over MCP (stdio)
  recall-kb migrate --kb <folder> [--apply]   bring a knowledge base to the standard layout
  recall-kb --version
The folder can also come from RECALL_KB, the language from RECALL_LANG.`;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 ? process.argv[i + 1] : undefined;
}

async function kbFolder(): Promise<string> {
  const kbArg = arg("kb") ?? process.env.RECALL_KB;
  if (!kbArg) {
    console.error(USAGE);
    process.exit(1);
  }
  const root = path.resolve(kbArg);
  const stat = await fs.stat(root).catch(() => null);
  if (!stat?.isDirectory()) {
    console.error(`Knowledge base folder not found: ${root}`);
    process.exit(1);
  }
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

  if (process.argv[2] === "migrate") {
    const kb = new Kb(await kbFolder());
    const plan = await planMigration(kb);
    console.log(describePlan(plan));
    if (!process.argv.includes("--apply")) {
      if (plan.moves.length) console.log("\nNothing changed yet. Run again with --apply to move the pages.");
      return;
    }
    await applyMigration(kb, plan);
    console.log(`\nDone: ${plan.moves.length} pages moved. Links keep working, they point to page names.`);
    return;
  }

  const root = await kbFolder();
  // Language of the few labels Recall writes into pages; the model writes everything else
  const lang = parseLang(arg("lang") ?? process.env.RECALL_LANG);

  // stdout belongs to the MCP protocol, so anything for humans goes to stderr
  const server = createServer(root, { lang });
  await server.connect(new StdioServerTransport());
  console.error(`Recall ${VERSION} serving ${root}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
