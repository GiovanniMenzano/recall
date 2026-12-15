// What happens when a person, not an AI app, starts Recall (a double-click on the downloaded file):
// Recall copies itself to a fixed folder, so the apps never point at Downloads, and opens the
// dashboard in the browser. Only one dashboard runs: a second double-click reopens the first one
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { Launch } from "./apps.js";
import { HOST, startHttp } from "./http.js";
import { Lang, systemLang } from "./labels.js";
import { DEFAULT_FOLDER, DEFAULT_PORT, loadSettings, settingsFile } from "./settings.js";
import { initIfEmpty } from "./templates.js";
import { Kb } from "./kb.js";

// True inside the single-file build. getBuiltinModule keeps this working in the plain Node build too
export function isSea(): boolean {
  try {
    const sea = process.getBuiltinModule?.("node:sea") as { isSea(): boolean } | undefined;
    return !!sea?.isSea();
  } catch {
    return false;
  }
}

export function installDir(): string {
  if (process.env.RECALL_INSTALL_DIR) return path.resolve(process.env.RECALL_INSTALL_DIR);
  const home = os.homedir();
  if (process.platform === "win32") return path.join(process.env.LOCALAPPDATA ?? path.join(home, "AppData", "Local"), "Programs", "Recall");
  if (process.platform === "darwin") return path.join(home, "Library", "Application Support", "Recall", "bin");
  return path.join(process.env.XDG_DATA_HOME ?? path.join(home, ".local", "share"), "recall", "bin");
}

export function installedExe(): string {
  return path.join(installDir(), process.platform === "win32" ? "recall.exe" : "recall");
}

function same(a: string, b: string): boolean {
  const norm = (p: string) => (process.platform === "linux" ? path.resolve(p) : path.resolve(p).toLowerCase());
  return norm(a) === norm(b);
}

// Copies this executable to its fixed place and returns that path
export async function selfInstall(): Promise<string> {
  const target = installedExe();
  if (same(process.execPath, target)) return target;
  await fs.mkdir(installDir(), { recursive: true });
  // On Windows an exe in use cannot be overwritten, but it can be renamed out of the way
  const old = `${target}.old`;
  await fs.rm(old, { force: true }).catch(() => undefined);
  await fs.rename(target, old).catch(() => undefined);
  try {
    await fs.copyFile(process.execPath, target);
  } catch (e) {
    // Put the working copy back, or every app would point at a missing file
    await fs.rename(old, target).catch(() => undefined);
    throw e;
  }
  if (process.platform !== "win32") await fs.chmod(target, 0o755);
  await fs.rm(old, { force: true }).catch(() => undefined);
  return target;
}

export function openBrowser(url: string) {
  const [cmd, args] =
    process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  try {
    spawn(cmd, args, { detached: true, stdio: "ignore", windowsHide: true }).unref();
  } catch {
    // No browser to open: the address is printed anyway
  }
}

interface Running {
  port: number;
  token: string;
}

const runningFile = () => path.join(path.dirname(settingsFile()), "dashboard.json");

// Is a dashboard from an earlier double-click still answering?
function alive(r: Running): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get({ host: HOST, port: r.port, path: "/api/state", headers: { "x-recall-token": r.token }, timeout: 1500 }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

const MESSAGES: Record<Lang, (url: string) => string> = {
  en: (url) =>
    `Recall is open in your browser. If it did not open, paste this address there:\n\n  ${url}\n\nKeep this window open while you use the dashboard, and close it when you are done:\nyour AI apps keep using Recall without it.`,
  it: (url) =>
    `Recall è aperto nel browser. Se non si è aperto, incolla lì questo indirizzo:\n\n  ${url}\n\nLascia aperta questa finestra mentre usi la dashboard, e chiudila quando hai finito:\nle tue app di IA continuano a usare Recall anche senza.`,
};

// browser: false when someone else shows the page (the Tauri window, or a test)
export async function openDashboard(launch: Launch, browser = true): Promise<void> {
  const settings = await loadSettings();
  const lang = settings.lang ?? systemLang();
  const file = runningFile();

  const before = await fs
    .readFile(file, "utf8")
    .then((t) => JSON.parse(t) as Running)
    .catch(() => null);
  if (before && (await alive(before))) {
    const url = `http://${HOST}:${before.port}/#t=${before.token}`;
    if (browser) openBrowser(url);
    console.log(MESSAGES[lang](url));
    return;
  }

  const token = randomBytes(24).toString("hex");
  const target = async () => {
    const s = await loadSettings();
    const kb = s.kb ?? DEFAULT_FOLDER;
    const l = s.lang ?? systemLang();
    await fs.mkdir(kb, { recursive: true });
    await initIfEmpty(new Kb(kb), l);
    return { kb, opts: { lang: l } };
  };
  const dashboard = { token, settingsFile: settingsFile(), launch };
  const server = await startHttp(target, { lang }, settings.port ?? DEFAULT_PORT, dashboard).catch(() =>
    // The usual port is taken (maybe by recall --http): any free one will do
    startHttp(target, { lang }, 0, dashboard),
  );
  const port = (server.address() as { port: number }).port;
  await fs.mkdir(path.dirname(file), { recursive: true });
  // Only this user may read the token: on a shared Mac or Linux the home folder can be open to others
  await fs.writeFile(file, JSON.stringify({ port, token }) + "\n", { encoding: "utf8", mode: 0o600 });
  const url = `http://${HOST}:${port}/#t=${token}`;
  if (browser) openBrowser(url);
  console.log(MESSAGES[lang](url));
}
