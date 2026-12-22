// The dashboard's API: what the page in the browser (and later the Tauri window) can ask and change.
// Every call needs the token that was in the address Recall opened, so other programs and web
// pages cannot change the settings or the apps
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { timingSafeEqual } from "node:crypto";
import { App, Launch, claudeApps, configure, findClaude, installedApps, isConnected, knownApps } from "./apps.js";
import { Kb, parseFrontmatter, setFrontmatterField, today } from "./kb.js";
import { entries, inGraph, overview, pageInfo } from "./overview.js";
import { lintIssues } from "./tools.js";
import { LANGS, Lang, parseLang, systemLang } from "./labels.js";
// Each language named in itself, so a person finds their own in the list
const NATIVE: Record<Lang, string> = { en: "English", it: "Italiano" };
import { FolderState, inspectFolder, moveMemory } from "./relocate.js";
import { DEFAULT_FOLDER, Settings, UPDATE_MODES, UpdateMode, loadSettings, saveSettings } from "./settings.js";
import { quote } from "./setup.js";
import { initIfEmpty } from "./templates.js";
import { VERSION } from "./server.js";
import { PAGE } from "./dashboard-page.js";
import { UpdateError, type Updater } from "./update.js";

export interface Dashboard {
  token: string;
  settingsFile: string;
  launch: Launch;
  apps?: App[];
  // Claude Code and Claude Desktop, only shown: Recall never edits their settings
  claude?: App[];
  // Runs Claude Code's command; null when it is not on this computer. Tests pass a fake
  claudeCli?: ((args: string[]) => Promise<unknown>) | null;
  // Where the Claude Desktop extension comes from, and how a file opens in its own app
  mcpbUrl?: string;
  open?: (file: string) => void;
  // Address of the MCP endpoint on this same server, shown to the user
  mcpUrl: string;
  // Only the dashboard started by a person has one: tests and --http do not
  updater?: Updater;
}

// Operations that change files or apps; a restart for an update waits for them to end
const running = new Set<Promise<unknown>>();
function track<T>(p: Promise<T>): Promise<T> {
  running.add(p);
  void p.finally(() => running.delete(p)).catch(() => undefined);
  return p;
}
export async function idle(): Promise<void> {
  while (running.size) await Promise.allSettled([...running]);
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

async function state(d: Dashboard) {
  const s = await loadSettings(d.settingsFile);
  const kb = s.kb ?? DEFAULT_FOLDER;
  const lang = s.lang ?? systemLang();
  const folder = await inspectFolder(kb);
  const pages = folder === "memory" ? (await new Kb(kb).pages()).filter(inGraph).length : 0;
  const status = async (list: App[]) => {
    const found = new Set(await installedApps(list));
    return Promise.all(list.map(async (a) => ({ id: a.id, name: a.name, installed: found.has(a), connected: found.has(a) && (await isConnected(a)) })));
  };
  const apps = await status(d.apps ?? knownApps());
  const cli = d.claudeCli !== undefined ? d.claudeCli : await findClaude();
  const claude = (await status(d.claude ?? claudeApps())).map((a) => ({ ...a, cli: a.id === "claude-code" && !!cli }));
  return {
    version: VERSION,
    configured: !!s.kb,
    kb,
    lang,
    langs: LANGS.map((id) => ({ id, name: NATIVE[id] })),
    memory: { folder, pages },
    apps,
    claude,
    graphStart: s.graphStart ?? "all",
    updates: s.updates ?? "auto",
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
  if (id === "claude-code") return { "claude-code": await claudeCode(d, connect !== false) };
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

// Remove first: add refuses a name that exists, and a moved Recall needs its new path anyway
async function claudeCode(d: Dashboard, connect: boolean): Promise<string> {
  const run = d.claudeCli !== undefined ? d.claudeCli : await findClaude();
  if (!run) throw new Error("Claude Code's claude command is not on this computer: copy the command instead.");
  const name = ["-s", "user", "recall"];
  try {
    await run(["mcp", "remove", ...name]).catch((e) => { if (!connect) throw e; });
    if (connect) await run(["mcp", "add", ...name, "--", d.launch.command, ...d.launch.args]);
    return connect ? "connected" : "disconnected";
  } catch (e) {
    return `error: ${(e as Error).message}`;
  }
}

const MCPB = "https://github.com/jreloaded/recall/releases/latest/download/recall.mcpb";

// Downloads the extension and opens it: Claude Desktop then asks the user to install it
async function installDesktop(d: Dashboard) {
  const r = await fetch(d.mcpbUrl ?? MCPB).catch(() => null);
  if (!r?.ok) throw new Error("The extension could not be downloaded. Check the connection, or download it from the link.");
  const file = path.join(os.tmpdir(), "recall.mcpb");
  await fs.writeFile(file, Buffer.from(await r.arrayBuffer()));
  if (d.open) d.open(file);
  else {
    const cmd = process.platform === "win32" ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open";
    spawn(cmd, [file], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
  }
  return { file };
}

// Opens the memory folder in the file manager. Only ever the saved folder, never a path from the
// request, and no shell in between
async function openFolder(d: Dashboard) {
  const kb = (await loadSettings(d.settingsFile)).kb ?? DEFAULT_FOLDER;
  if ((await inspectFolder(kb)) === "missing") throw new Error("The memory folder does not exist yet.");
  const cmd = process.platform === "win32" ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open";
  spawn(cmd, [kb], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
  return { opened: kb };
}

// The saved memory, or null while there is none to show yet
async function memory(d: Dashboard): Promise<{ dir: string; kb: Kb; lang: Lang } | null> {
  const s = await loadSettings(d.settingsFile);
  const dir = s.kb ?? DEFAULT_FOLDER;
  return (await inspectFolder(dir)) === "memory" ? { dir, kb: new Kb(dir), lang: s.lang ?? systemLang() } : null;
}

const EMPTY = { nodes: [], edges: [], counts: { pages: 0, decisions: 0, ideas: 0, todos: 0 }, topics: [], recent: [], problems: [] };

// Every path from the page must be one of the memory's own pages: nothing else is ever read, opened or changed
async function page(d: Dashboard, rel: unknown) {
  const m = await memory(d);
  const p = m && typeof rel === "string" ? (await m.kb.pages()).find((x) => x.path === rel) : undefined;
  if (!m || !p) throw new Error("Unknown page.");
  return { ...m, page: p };
}

async function openPage(d: Dashboard, rel: unknown) {
  const { dir, page: p } = await page(d, rel);
  const cmd = process.platform === "win32" ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open";
  spawn(cmd, [path.join(dir, p.path)], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
  return { opened: p.path };
}

// One dismiss at a time: two quick clicks on one page would each rewrite the old text and lose the other
let dismissing: Promise<unknown> = Promise.resolve();
function queue<T>(job: () => Promise<T>): Promise<T> {
  const run = dismissing.then(job);
  dismissing = run.catch(() => {});
  return run;
}
const dismiss = (d: Dashboard, rel: unknown, ok: unknown) => queue(() => dismissOne(d, rel, ok));

// The page before and after the last dismiss, for Undo; lost when Recall restarts, like the toast that offers it
const undos = new Map<string, { before: string; after: string }>();

async function undismiss(d: Dashboard, rel: unknown) {
  const { kb, dir, page: p } = await page(d, rel);
  const key = `${dir}\n${p.path}`;
  const u = undos.get(key);
  if (!u) throw new Error("Nothing to undo on this page.");
  if (p.text !== u.after) throw new Error("The page changed after that, so it cannot be undone.");
  undos.delete(key);
  await kb.writeAtomic(p.path, u.before);
  await kb.appendLog("dashboard", "edit", `undid a dismiss -> [[${p.name}]]`);
  return { done: true };
}

// "Not a secret", "It's fine" and "Still true": only for a problem lint reports right now on that page
async function dismissOne(d: Dashboard, rel: unknown, ok: unknown) {
  const { kb, dir, lang, page: p } = await page(d, rel);
  // Only problems that carry an ok token can be dismissed: without this, undefined would match the others
  if (typeof ok !== "string" || !ok) throw new Error("That problem is not on this page.");
  if (!p.hasFrontmatter || p.frontmatterError) throw new Error("Fix the page's header first: it is not valid.");
  const issue = (await lintIssues(kb, { lang })).issues.find((i) => i.path === p.path && i.ok === ok);
  if (!issue) throw new Error("That problem is not on this page.");
  const list = Array.isArray(p.data.ok) ? p.data.ok.map(String) : [];
  const next = issue.ok === "stale" ? setFrontmatterField(p.text, "updated", today()) : setFrontmatterField(p.text, "ok", JSON.stringify([...list, issue.ok]));
  // A hand-written ok list over several lines would be cut by the one-line rewrite: refuse instead of breaking the page
  if (parseFrontmatter(next).error) throw new Error("Could not update the page's header: edit its ok field by hand.");
  await kb.writeAtomic(p.path, next);
  undos.set(`${dir}\n${p.path}`, { before: p.text, after: next });
  await kb.appendLog("dashboard", "edit", `dismissed ${issue.kind} -> [[${p.name}]]`);
  return { done: true };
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
      return json(res, 200, await track(changeMemory(d, b.kb, b.lang, b.mode))), true;
    }
    if (req.method === "POST" && url.pathname === "/api/open") return json(res, 200, await openFolder(d)), true;
    if (req.method === "GET" && url.pathname === "/api/overview") {
      const m = await memory(d);
      return json(res, 200, m ? await overview(m.kb, { lang: m.lang }) : EMPTY), true;
    }
    if (req.method === "GET" && url.pathname === "/api/entries") {
      const kind = url.searchParams.get("kind");
      if (kind !== "decision" && kind !== "idea" && kind !== "todo") throw new Error("Unknown kind of entry.");
      const m = await memory(d);
      return json(res, 200, m ? await entries(m.kb, kind, { lang: m.lang }) : []), true;
    }
    if (req.method === "GET" && url.pathname === "/api/page") {
      const { kb, page: p } = await page(d, url.searchParams.get("path"));
      return json(res, 200, await pageInfo(kb, p.path)), true;
    }
    if (req.method === "POST" && url.pathname === "/api/open-page") return json(res, 200, await openPage(d, (await body(req)).path)), true;
    if (req.method === "POST" && url.pathname === "/api/dismiss") {
      const b = await body(req);
      return json(res, 200, await track(dismiss(d, b.path, b.ok))), true;
    }
    if (req.method === "POST" && url.pathname === "/api/undismiss") {
      const b = await body(req);
      return json(res, 200, await track(queue(() => undismiss(d, b.path)))), true;
    }
    if (req.method === "POST" && url.pathname === "/api/settings") {
      const b = await body(req);
      const patch: Settings = {};
      if (b.graphStart !== undefined) {
        if (b.graphStart !== "all" && b.graphStart !== "last") throw new Error("graphStart must be all or last.");
        patch.graphStart = b.graphStart;
      }
      if (b.updates !== undefined) {
        if (!UPDATE_MODES.includes(b.updates as UpdateMode)) throw new Error("updates must be auto, notify or off.");
        patch.updates = b.updates as UpdateMode;
      }
      if (!Object.keys(patch).length) throw new Error("Nothing to save.");
      return json(res, 200, await saveSettings(patch, d.settingsFile)), true;
    }
    if (req.method === "POST" && url.pathname === "/api/claude-desktop") return json(res, 200, await track(installDesktop(d))), true;
    if (req.method === "POST" && url.pathname === "/api/apps") {
      const b = await body(req);
      return json(res, 200, await track(setApps(d, b.id, b.connect))), true;
    }
    if (url.pathname.startsWith("/api/update")) {
      const u = d.updater;
      if (!u) return json(res, 404, { error: "Updates are not available here." }), true;
      if (req.method === "GET" && url.pathname === "/api/update") return u.seen(), json(res, 200, u.state()), true;
      if (req.method === "POST" && url.pathname === "/api/update/check") return json(res, 200, await u.check()), true;
      if (req.method === "POST" && url.pathname === "/api/update/apply") return json(res, 200, await u.apply({ wait: !!(await body(req)).wait })), true;
      if (req.method === "POST" && url.pathname === "/api/update/restart") return await u.restartNow(), json(res, 200, u.state()), true;
      if (req.method === "POST" && url.pathname === "/api/update/later") return u.later(), json(res, 200, u.state()), true;
    }
    json(res, 404, { error: "Unknown request" });
  } catch (e) {
    // The code tells the page which message to show in its own language
    json(res, 400, { error: (e as Error).message, code: e instanceof UpdateError ? e.code : undefined });
  }
  return true;
}
