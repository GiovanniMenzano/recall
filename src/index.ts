#!/usr/bin/env node
import { promises as fs } from "node:fs";
import path from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { VERSION, createServer } from "./server.js";
import { LANGS, parseLang } from "./labels.js";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  if (process.argv.includes("--version")) {
    console.log(VERSION);
    return;
  }
  const kbArg = arg("kb") ?? process.env.RECALL_KB;
  if (!kbArg) {
    console.error(`Usage: recall-kb --kb <folder> [--lang ${LANGS.join("|")}]   (or set RECALL_KB)`);
    process.exit(1);
  }
  const root = path.resolve(kbArg);
  const stat = await fs.stat(root).catch(() => null);
  if (!stat?.isDirectory()) {
    console.error(`Knowledge base folder not found: ${root}`);
    process.exit(1);
  }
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
