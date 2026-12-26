// The AI apps Recall can register itself in, and where each keeps its list of MCP servers on
// Windows, macOS and Linux
import { execFile } from "node:child_process";
import { existsSync, promises as fs, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export interface Launch {
  command: string;
  args: string[];
}

export interface App {
  id: string;
  name: string;
  // The folder that tells us the app is installed. The config file inside may not exist yet
  dir: string;
  file: string;
  format: "json" | "toml";
  // JSON only: the key that holds the servers, and how one entry looks
  key?: string;
  entry?: (l: Launch) => Record<string, unknown>;
}

// Per-user settings folder of desktop apps
export function appData(): string {
  if (process.platform === "win32") return process.env.APPDATA ?? path.join(os.homedir(), "AppData", "Roaming");
  if (process.platform === "darwin") return path.join(os.homedir(), "Library", "Application Support");
  return process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), ".config");
}

const plain = (l: Launch) => ({ command: l.command, args: l.args });

// LM Studio writes where its folder is in a pointer file: older installs still use ~/.cache/lm-studio
function lmStudio(home: string): string {
  try {
    const dir = readFileSync(path.join(home, ".lmstudio-home-pointer"), "utf8").trim();
    if (path.isAbsolute(dir)) return dir;
  } catch {
    // No pointer: the usual folder
  }
  return path.join(home, ".lmstudio");
}

// On Windows the Claude Desktop from the store package keeps its files in its own folder, and older
// versions of it in the package's private copy of %APPDATA%. Everywhere else it is the usual folder
export function claudeDesktop(local = process.env.LOCALAPPDATA): string {
  const own = local ? [path.join(local, "Claude-Data", "claude_pzs8sxrjxfjjc"), path.join(local, "Packages", "Claude_pzs8sxrjxfjjc", "LocalCache", "Roaming", "Claude")] : [];
  return own.find((d) => existsSync(d)) ?? path.join(appData(), "Claude");
}

export function knownApps(home = os.homedir()): App[] {
  const h = (...p: string[]) => path.join(home, ...p);
  return [
    // Its file also holds the app's own settings. Claude reads the servers again before it saves, so ours stays
    { id: "claude-desktop", name: "Claude Desktop", dir: claudeDesktop(), file: path.join(claudeDesktop(), "claude_desktop_config.json"), format: "json", key: "mcpServers", entry: plain },
    // The ChatGPT desktop app reads the same file as the Codex CLI
    { id: "codex", name: "ChatGPT desktop / Codex", dir: h(".codex"), file: h(".codex", "config.toml"), format: "toml" },
    { id: "cursor", name: "Cursor", dir: h(".cursor"), file: h(".cursor", "mcp.json"), format: "json", key: "mcpServers", entry: plain },
    {
      id: "vscode",
      name: "VS Code",
      dir: path.join(appData(), "Code", "User"),
      file: path.join(appData(), "Code", "User", "mcp.json"),
      format: "json",
      key: "servers",
      entry: (l) => ({ type: "stdio", ...plain(l) }),
    },
    { id: "antigravity", name: "Antigravity", dir: h(".gemini", "config"), file: h(".gemini", "config", "mcp_config.json"), format: "json", key: "mcpServers", entry: plain },
    { id: "gemini-cli", name: "Gemini CLI", dir: h(".gemini"), file: h(".gemini", "settings.json"), format: "json", key: "mcpServers", entry: plain },
    {
      id: "copilot-cli",
      name: "GitHub Copilot CLI",
      dir: h(".copilot"),
      file: h(".copilot", "mcp-config.json"),
      format: "json",
      key: "mcpServers",
      entry: (l) => ({ type: "local", ...plain(l), tools: ["*"] }),
    },
    { id: "windsurf", name: "Windsurf", dir: h(".codeium", "windsurf"), file: h(".codeium", "windsurf", "mcp_config.json"), format: "json", key: "mcpServers", entry: plain },
    { id: "lmstudio", name: "LM Studio", dir: lmStudio(home), file: path.join(lmStudio(home), "mcp.json"), format: "json", key: "mcpServers", entry: plain },
  ];
}

async function exists(p: string): Promise<boolean> {
  return fs.access(p).then(
    () => true,
    () => false,
  );
}

// Claude Code, read only: it rewrites its file while it runs, so Recall goes through its command instead
export function claudeApps(home = os.homedir()): App[] {
  return [
    { id: "claude-code", name: "Claude Code", dir: path.join(home, ".claude"), file: path.join(home, ".claude.json"), format: "json", key: "mcpServers" },
  ];
}

// Up to 0.8.1 Claude Desktop got Recall as an extension, which only Claude can remove.
// shortcut: matches the extension folder by a name ending in recall, check it if Claude Desktop renames them
async function hasExtension(app: App): Promise<boolean> {
  const names = await fs.readdir(path.join(app.dir, "Claude Extensions")).catch(() => [] as string[]);
  return names.some((n) => /(^|[.])recall$/i.test(n));
}

// Claude Code's own command. Recall connects through it, so only Claude Code writes its settings.
// shortcut: looks for claude.exe on PATH and in ~/.local/bin; npm's claude.cmd needs a shell, add it if people ask
export async function findClaude(home = os.homedir()): Promise<((args: string[]) => Promise<unknown>) | null> {
  const name = process.platform === "win32" ? "claude.exe" : "claude";
  for (const dir of [...(process.env.PATH ?? "").split(path.delimiter), path.join(home, ".local", "bin")]) {
    const file = dir && path.join(dir, name);
    if (file && (await exists(file))) {
      return (args) => new Promise((ok, fail) => execFile(file, args, { timeout: 60_000, windowsHide: true }, (e, _out, err) => (e ? fail(new Error(err.trim() || e.message)) : ok(null))));
    }
  }
  return null;
}

export async function installedApps(apps = knownApps()): Promise<App[]> {
  const out: App[] = [];
  for (const a of apps) {
    // Gemini CLI shares ~/.gemini with Antigravity: count it only when its own settings file is there
    if (a.id === "gemini-cli" ? await exists(a.file) : await exists(a.dir)) out.push(a);
  }
  return out;
}

// ---------- TOML, only the bit we need: our own [mcp_servers.recall] table ----------

const TOML_HEADER = "[mcp_servers.recall]";

function tomlString(s: string): string {
  return JSON.stringify(s);
}

function withoutTomlTable(text: string): string {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === TOML_HEADER);
  if (start === -1) return text;
  let end = lines.findIndex((l, i) => i > start && /^\s*\[/.test(l));
  if (end === -1) end = lines.length;
  lines.splice(start, end - start);
  return lines.join("\n");
}

function setToml(text: string, l: Launch | null): string {
  let out = withoutTomlTable(text).replace(/\s*$/, "");
  if (l) {
    const table = [TOML_HEADER, `command = ${tomlString(l.command)}`, `args = [${l.args.map(tomlString).join(", ")}]`].join("\n");
    out = out ? `${out}\n\n${table}` : table;
  }
  return out ? `${out}\n` : "";
}

function hasToml(text: string): boolean {
  return text.split(/\r?\n/).some((l) => l.trim() === TOML_HEADER);
}

// ---------- read, change, write ----------

export type Outcome = "added" | "updated" | "removed" | "absent";

// Adds or replaces the "recall" entry (or removes it when launch is null), keeping everything else.
// The first time it touches a file it keeps a copy next to it, ending in .before-recall
export async function configure(app: App, launch: Launch | null): Promise<Outcome> {
  // Next to the extension our entry would start Recall twice
  if (app.id === "claude-desktop" && (await hasExtension(app))) throw new Error("Recall is in Claude Desktop as an extension. Remove it there first, in Settings, Extensions.");
  const text = (await exists(app.file)) ? await fs.readFile(app.file, "utf8") : "";
  let next: string;
  let had: boolean;

  if (app.format === "toml") {
    had = hasToml(text);
    next = setToml(text, launch);
  } else {
    let data: Record<string, unknown> = {};
    if (text.trim()) {
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`${app.file} is not valid JSON, so it was left alone. Fix it or add Recall by hand.`);
      }
    }
    const servers = (data[app.key!] && typeof data[app.key!] === "object" ? data[app.key!] : {}) as Record<string, unknown>;
    had = "recall" in servers;
    if (launch) servers.recall = app.entry!(launch);
    else delete servers.recall;
    data[app.key!] = servers;
    next = JSON.stringify(data, null, 2) + "\n";
  }

  if (!launch && !had) return "absent";
  if (next === text) return "updated";
  const backup = `${app.file}.before-recall`;
  if (text && !(await exists(backup))) await fs.writeFile(backup, text, "utf8");
  await fs.mkdir(path.dirname(app.file), { recursive: true });
  const tmp = `${app.file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, next, "utf8");
  await fs.rename(tmp, app.file);
  return launch ? (had ? "updated" : "added") : "removed";
}

// Is Recall already in this app's config? Used by the dashboard to show the state of each app
export async function isConnected(app: App): Promise<boolean> {
  if (app.id === "claude-desktop" && (await hasExtension(app))) return true;
  const text = (await exists(app.file)) ? await fs.readFile(app.file, "utf8") : "";
  if (app.format === "toml") return hasToml(text);
  try {
    const servers = JSON.parse(text || "{}")[app.key!];
    return !!servers && typeof servers === "object" && "recall" in servers;
  } catch {
    return false;
  }
}
