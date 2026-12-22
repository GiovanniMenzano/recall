import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startHttp } from "../src/http.js";
import { installedExe, installedIsNewer, openDashboard } from "../src/install.js";
import { saveSettings } from "../src/settings.js";
import { UpdateError, Updater, UpdaterOptions, assetName, cleanOld, download, latestRelease, newer, swapIn } from "../src/update.js";

let dir: string;
let server: http.Server;
let base: string;
// What the fake GitHub serves: path -> body. Tests change it before each request
let files: Record<string, string>;
// Status codes other than 200, by path
let codes: Record<string, number>;
const hits: string[] = [];

const BYTES = "the new recall";
const sha = (t: string) => createHash("sha256").update(t).digest("hex");
const NAME = assetName() ?? "recall-linux-x64";

function release(version: string, assets: string[]) {
  return JSON.stringify({
    tag_name: `v${version}`,
    html_url: `${base}/page/${version}`,
    assets: assets.map((n) => ({ name: n, browser_download_url: `${base}/dl/${n}` })),
  });
}

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "recall-update-"));
  hits.length = 0;
  server = http.createServer((req, res) => {
    hits.push(req.url ?? "");
    const body = files[req.url ?? ""];
    if (body === undefined) return res.writeHead(404).end();
    res.writeHead(codes[req.url ?? ""] ?? 200).end(body);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  codes = {};
  files = {
    "/release": release("0.8.0", [NAME, `${NAME}.sha256`]),
    [`/dl/${NAME}`]: BYTES,
    [`/dl/${NAME}.sha256`]: sha(BYTES) + "\n",
  };
});

afterEach(async () => {
  server.close();
  await fs.rm(dir, { recursive: true, force: true });
});

describe("update helpers", () => {
  it("newer compares numbers, not text", () => {
    expect(newer("0.10.0", "0.9.9")).toBe(true);
    expect(newer("v0.8.0", "0.8.0")).toBe(false);
    expect(newer("0.7.0", "0.8.0")).toBe(false);
  });

  it("assetName knows the three builds and nothing else", () => {
    expect(assetName("win32", "x64")).toBe("recall-windows-x64.exe");
    expect(assetName("darwin", "arm64")).toBe("recall-macos-arm64");
    expect(assetName("linux", "x64")).toBe("recall-linux-x64");
    expect(assetName("darwin", "x64")).toBeNull();
  });

  it("latestRelease reads version, page and this system's asset", async () => {
    const r = await latestRelease(`${base}/release`);
    expect(r.version).toBe("0.8.0");
    expect(r.page).toBe(`${base}/page/0.8.0`);
    expect(r.asset).toEqual({ url: `${base}/dl/${NAME}`, sha256Url: `${base}/dl/${NAME}.sha256` });
  });

  it("latestRelease without a .sha256 has no asset", async () => {
    files["/release"] = release("0.8.0", [NAME]);
    expect((await latestRelease(`${base}/release`)).asset).toBeNull();
  });

  it("latestRelease takes files only from GitHub or the address it asked", async () => {
    const at = (url: string, sum: string) => JSON.stringify({ tag_name: "v0.8.0", assets: [{ name: NAME, browser_download_url: url }, { name: `${NAME}.sha256`, browser_download_url: sum }] });
    files["/release"] = at("https://evil.example/recall", `${base}/dl/${NAME}.sha256`);
    expect((await latestRelease(`${base}/release`)).asset).toBeNull();
    files["/release"] = at(`http://github.com/jreloaded/recall/releases/download/v0.8.0/${NAME}`, `${base}/dl/${NAME}.sha256`);
    expect((await latestRelease(`${base}/release`)).asset).toBeNull();
    const gh = `https://github.com/jreloaded/recall/releases/download/v0.8.0/${NAME}`;
    files["/release"] = at(gh, `${gh}.sha256`);
    expect((await latestRelease(`${base}/release`)).asset).toEqual({ url: gh, sha256Url: `${gh}.sha256` });
  });

  it("a GitHub limit on requests is not reported as no connection", async () => {
    codes["/release"] = 403;
    await expect(latestRelease(`${base}/release`)).rejects.toMatchObject({ code: "limited" });
  });

  it("latestRelease offline throws offline", async () => {
    server.close();
    await expect(latestRelease(`${base}/release`)).rejects.toMatchObject({ code: "offline" });
  });

  it("download accepts a checksum with a filename after it", async () => {
    files[`/dl/${NAME}.sha256`] = `${sha(BYTES).toUpperCase()}  ${NAME}\n`;
    const dest = path.join(dir, "recall.new");
    await download(`${base}/dl/${NAME}`, `${base}/dl/${NAME}.sha256`, dest);
    expect(await fs.readFile(dest, "utf8")).toBe(BYTES);
  });

  it("download with a wrong checksum leaves no file", async () => {
    files[`/dl/${NAME}.sha256`] = sha("something else");
    const dest = path.join(dir, "recall.new");
    const e = await download(`${base}/dl/${NAME}`, `${base}/dl/${NAME}.sha256`, dest).catch((x) => x);
    expect(e).toBeInstanceOf(UpdateError);
    expect(e.code).toBe("broken");
    await expect(fs.stat(dest)).rejects.toThrow();
  });

  it("download refuses a checksum file that is too long, before fetching the program", async () => {
    files[`/dl/${NAME}.sha256`] = "a".repeat(2 * 1024 * 1024);
    const dest = path.join(dir, "recall.new");
    await expect(download(`${base}/dl/${NAME}`, `${base}/dl/${NAME}.sha256`, dest)).rejects.toMatchObject({ code: "broken" });
    expect(hits).not.toContain(`/dl/${NAME}`);
  });

  it("swapIn works twice in a row", async () => {
    const target = path.join(dir, "recall.exe");
    await fs.writeFile(target, "v1");
    await fs.writeFile(target + ".new", "v2");
    await swapIn(target + ".new", target);
    await fs.writeFile(target + ".new", "v3");
    await swapIn(target + ".new", target);
    expect(await fs.readFile(target, "utf8")).toBe("v3");
    expect((await fs.readdir(dir)).filter((f) => f.endsWith(".old")).length).toBe(2);
    await cleanOld(dir);
    expect(await fs.readdir(dir)).toEqual(["recall.exe"]);
  });

  it("swapIn puts the old file back when the new one is missing", async () => {
    const target = path.join(dir, "recall.exe");
    await fs.writeFile(target, "v1");
    await expect(swapIn(path.join(dir, "missing"), target)).rejects.toThrow();
    expect(await fs.readFile(target, "utf8")).toBe("v1");
  });
});

describe("updater", () => {
  let restarts: number;
  let target: string;
  const make = (o: Partial<UpdaterOptions> = {}) =>
    new Updater({
      api: `${base}/release`,
      current: "0.7.0",
      target,
      mode: async () => "notify",
      restart: async () => void restarts++,
      idle: async () => {},
      run: async () => "0.8.0",
      ...o,
    });
  const downloads = () => hits.filter((h) => h === `/dl/${NAME}`).length;

  beforeEach(async () => {
    restarts = 0;
    target = path.join(dir, "recall.exe");
    await fs.writeFile(target, "v1");
  });

  it("check finds a newer version and nothing for the same one", async () => {
    const s = await make().check();
    expect(s.latest).toBe("0.8.0");
    expect(s.canInstall).toBe(true);
    expect((await make({ current: "0.8.0" }).check()).latest).toBeNull();
  });

  it("no asset means notice only", async () => {
    files["/release"] = release("0.8.0", []);
    const u = make();
    expect((await u.check()).canInstall).toBe(false);
    await expect(u.apply({ wait: false })).rejects.toMatchObject({ code: "failed" });
    expect((await make({ target: null }).check()).canInstall).toBe(false);
  });

  it("apply swaps the file and restarts at once when asked", async () => {
    const u = make();
    await u.check();
    const s = await u.apply({ wait: false });
    expect(await fs.readFile(target, "utf8")).toBe(BYTES);
    expect(restarts).toBe(1);
    expect(s.step).toBe("restarting");
  });

  it("apply waits for the page when one is open", async () => {
    const u = make();
    await u.check();
    u.seen();
    expect((await u.apply({ wait: true })).step).toBe("ready");
    expect(restarts).toBe(0);
    await u.restartNow();
    expect(restarts).toBe(1);
  });

  it("a wrong version from the new file keeps the old one", async () => {
    const u = make({ run: async () => "0.7.0" });
    await u.check();
    await expect(u.apply({ wait: false })).rejects.toMatchObject({ code: "broken" });
    expect(await fs.readFile(target, "utf8")).toBe("v1");
    expect(await fs.readdir(dir)).toEqual(["recall.exe"]);
    expect(u.state().error?.code).toBe("broken");
    expect(u.state().step).toBe("idle");
  });

  it("a failed version is not retried by the timer", async () => {
    const u = make({ mode: async () => "auto", run: async () => null });
    await u.tick();
    await u.tick();
    expect(downloads()).toBe(1);
    expect(restarts).toBe(0);
  });

  it("apply runs once at a time", async () => {
    const u = make();
    await u.check();
    await Promise.all([u.apply({ wait: false }), u.apply({ wait: false })]);
    expect(restarts).toBe(1);
    expect(downloads()).toBe(1);
  });

  it("a check during an apply does not let a second apply start", async () => {
    const u = make();
    await u.check();
    const c = u.check();
    const a = u.apply({ wait: false });
    await c;
    const b = u.apply({ wait: false });
    await Promise.all([a, b]);
    expect(downloads()).toBe(1);
    expect(restarts).toBe(1);
  });

  it("two restarts at once restart once", async () => {
    const u = make({ idle: () => new Promise((r) => setTimeout(r, 50)) });
    await u.check();
    u.seen();
    await u.apply({ wait: true });
    await Promise.all([u.restartNow(), u.restartNow()]);
    expect(restarts).toBe(1);
  });

  it("an update error reaches the page with its kind", async () => {
    const u = make({ run: async () => "0.7.0" });
    await u.check();
    const settingsFile = path.join(dir, "settings.json");
    await saveSettings({ kb: path.join(dir, "kb"), lang: "en" }, settingsFile);
    const s = await startHttp(path.join(dir, "kb"), { lang: "en" }, 0, { token: "t", settingsFile, launch: { command: "x", args: [] }, apps: [], updater: u });
    try {
      const r = await fetch(`http://127.0.0.1:${(s.address() as { port: number }).port}/api/update/apply`, { method: "POST", body: "{}", headers: { "content-type": "application/json", "x-recall-token": "t" } });
      expect(r.status).toBe(400);
      expect(await r.json()).toMatchObject({ code: "broken" });
    } finally {
      s.close();
    }
  });

  it("mode off never checks on its own", async () => {
    await make({ mode: async () => "off" }).tick();
    expect(hits).toEqual([]);
  });
});

describe("start and resume", () => {
  const saved = { ...process.env };
  afterEach(() => {
    for (const k of ["RECALL_INSTALL_DIR", "RECALL_SETTINGS", "RECALL_UPDATE_API"]) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it("installedIsNewer only for a newer installed copy", async () => {
    process.env.RECALL_INSTALL_DIR = dir;
    expect(await installedIsNewer(async () => "99.0.0")).toBe(false); // nothing installed yet
    await fs.writeFile(installedExe(), "x");
    expect(await installedIsNewer(async () => "99.0.0")).toBe(true);
    expect(await installedIsNewer(async () => "0.0.1")).toBe(false);
    expect(await installedIsNewer(async () => null)).toBe(false);
  });

  it("resume reuses port and token", async () => {
    process.env.RECALL_SETTINGS = path.join(dir, "settings.json");
    process.env.RECALL_UPDATE_API = `${base}/release`;
    await saveSettings({ kb: path.join(dir, "kb"), lang: "en", updates: "off" });
    const free = http.createServer();
    await new Promise<void>((r) => free.listen(0, "127.0.0.1", r));
    const port = (free.address() as { port: number }).port;
    free.close();
    await fs.writeFile(path.join(dir, "dashboard.json"), JSON.stringify({ port, token: "t0" }));
    const s = await openDashboard({ command: "x", args: [] }, false, true);
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/state`, { headers: { "x-recall-token": "t0" } });
      expect(r.status).toBe(200);
    } finally {
      s?.close();
    }
  });
});
