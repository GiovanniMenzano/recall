// The dashboard's API: what the page in the browser (and later the Tauri window) can ask and change.
// Every call needs the token that was in the address Recall opened, so other programs and web
// pages cannot change the settings or the apps
import { promises as fs } from "node:fs";
import http from "node:http";
import path from "node:path";
import { timingSafeEqual } from "node:crypto";
import { App, Launch, configure, installedApps, isConnected, knownApps } from "./apps.js";
import { Kb } from "./kb.js";
import { LANGS, Lang, parseLang, systemLang } from "./labels.js";
// Each language named in itself, so a person finds their own in the list
const NATIVE: Record<Lang, string> = { en: "English", it: "Italiano" };
import { FolderState, inspectFolder, moveMemory } from "./relocate.js";
import { DEFAULT_FOLDER, loadSettings, saveSettings } from "./settings.js";
import { initIfEmpty } from "./templates.js";
import { VERSION } from "./server.js";
import { PAGE } from "./dashboard-page.js";

export interface Dashboard {
  token: string;
  settingsFile: string;
  launch: Launch;
  apps?: App[];
  // Address of the MCP endpoint on this same server, shown to the user
  mcpUrl: string;
}

function json(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }).end(JSON.stringify(body));
}

async function body(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 64 * 1024) throw new Error("Request too large");
  }
  return raw ? JSON.parse(raw) : {};
}

function tokenOk(req: http.IncomingMessage, token: string): boolean {
  const got = Buffer.from(String(req.headers["x-recall-token"] ?? ""));
  const want = Buffer.from(token);
  return got.length === want.length && timingSafeEqual(got, want);
}

function quote(s: string): string {
  return /[\s"]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s;
}

async function state(d: Dashboard) {
  const s = await loadSettings(d.settingsFile);
  const kb = s.kb ?? DEFAULT_FOLDER;
  const lang = s.lang ?? systemLang();
  const folder = await inspectFolder(kb);
  const pages = folder === "memory" ? (await new Kb(kb).pages()).length : 0;
  const all = d.apps ?? knownApps();
  const found = new Set(await installedApps(all));
  const apps = await Promise.all(all.map(async (a) => ({ id: a.id, name: a.name, installed: found.has(a), connected: found.has(a) && (await isConnected(a)) })));
  return {
    version: VERSION,
    configured: !!s.kb,
    kb,
    lang,
    langs: LANGS.map((id) => ({ id, name: NATIVE[id] })),
    memory: { folder, pages },
    apps,
    settingsFile: d.settingsFile,
    mcpUrl: d.mcpUrl,
    claudeCode: `claude mcp add -s user recall -- ${[d.launch.command, ...d.launch.args].map(quote).join(" ")}`,
  };
}

// mode: "move" takes the current memory along, "new" starts one (or uses the one already there)
async function changeMemory(d: Dashboard, kbArg: unknown, langArg: unknown, mode: unknown) {
  const s = await loadSettings(d.settingsFile);
  const lang: Lang = typeof langArg === "string" ? parseLang(langArg) : (s.lang ?? systemLang());
  if (typeof kbArg !== "string" || !kbArg.trim() || !path.isAbsolute(kbArg.trim())) throw new Error("Write the full path of a folder.");
  const target = path.resolve(kbArg.trim());
  const current = s.kb ? path.resolve(s.kb) : null;
  let moved = 0;

  if (target !== current) {
    const there: FolderState = await inspectFolder(target);
    if (there === "other") throw new Error("That folder already holds other files. Pick an empty folder, or the folder of a memory.");
    if (mode === "move") {
      if (!current || (await inspectFolder(current)) !== "memory") throw new Error("There is no memory to move yet.");
      if (there === "memory") throw new Error("That folder already holds a memory: Recall never mixes two of them.");
      moved = await moveMemory(current, target);
    }
  }
  await fs.mkdir(target, { recursive: true });
  await initIfEmpty(new Kb(target), lang);
  await saveSettings({ kb: target, lang }, d.settingsFile);
  return { moved };
}

async function setApps(d: Dashboard, id: unknown, connect: unknown) {
  const all = d.apps ?? knownApps();
  const found = await installedApps(all);
  const targets = id === "all" ? found : found.filter((a) => a.id === id);
  if (!targets.length) throw new Error("App not found on this computer.");
  const results: Record<string, string> = {};
  for (const a of targets) {
    try {
      results[a.id] = await configure(a, connect === false ? null : d.launch);
    } catch (e) {
      results[a.id] = `error: ${(e as Error).message}`;
    }
  }
  return results;
}

// Returns false when the request is not for the dashboard, so the caller can handle it
export async function handleDashboard(req: http.IncomingMessage, res: http.ServerResponse, url: URL, d: Dashboard): Promise<boolean> {
  if (req.method === "GET" && url.pathname === "/") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY" }).end(PAGE);
    return true;
  }
  if (!url.pathname.startsWith("/api/")) return false;
  if (!tokenOk(req, d.token)) {
    json(res, 401, { error: "Open the dashboard from Recall: this address has expired." });
    return true;
  }
  try {
    if (req.method === "GET" && url.pathname === "/api/state") return json(res, 200, await state(d)), true;
    if (req.method === "GET" && url.pathname === "/api/folder") return json(res, 200, { folder: await inspectFolder(path.resolve(url.searchParams.get("path") ?? "")) }), true;
    if (req.method === "POST" && url.pathname === "/api/memory") {
      const b = await body(req);
      return json(res, 200, await changeMemory(d, b.kb, b.lang, b.mode)), true;
    }
    if (req.method === "POST" && url.pathname === "/api/apps") {
      const b = await body(req);
      return json(res, 200, await setApps(d, b.id, b.connect)), true;
    }
    json(res, 404, { error: "Unknown request" });
  } catch (e) {
    json(res, 400, { error: (e as Error).message });
  }
  return true;
}
