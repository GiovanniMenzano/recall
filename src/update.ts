// Updates, done only by the dashboard: the engine the AI apps start never reaches the internet.
// The dashboard asks GitHub for the latest release, downloads the file for this system, checks it
// and swaps it in with the same rename trick the first install uses
import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { createWriteStream, promises as fs } from "node:fs";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { VERSION } from "./server.js";

export const RELEASES_API = "https://api.github.com/repos/jreloaded/recall/releases/latest";
const MAX_BYTES = 300 * 1024 * 1024;
const HEADERS = { "user-agent": `recall/${VERSION}`, accept: "application/vnd.github+json" };

export class UpdateError extends Error {
  constructor(
    public code: "offline" | "limited" | "broken" | "failed",
    message: string,
  ) {
    super(message);
  }
}

const parts = (v: string) => v.replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);

// True when version a comes after b
export function newer(a: string, b: string): boolean {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

// The file the release workflow publishes for this system, or null when there is none
export function assetName(platform: string = process.platform, arch: string = process.arch): string | null {
  const names: Record<string, string> = {
    "win32-x64": "recall-windows-x64.exe",
    "darwin-arm64": "recall-macos-arm64",
    "linux-x64": "recall-linux-x64",
  };
  return names[`${platform}-${arch}`] ?? null;
}

export interface Release {
  version: string;
  page: string;
  asset: { url: string; sha256Url: string } | null;
}

const offline = () => new UpdateError("offline", "Cannot reach GitHub.");

// Files only from GitHub, or from the address that was asked (the tests' fake GitHub)
function trusted(url: string, api: string): boolean {
  try {
    const u = new URL(url);
    return (u.protocol === "https:" && u.hostname === "github.com") || u.origin === new URL(api).origin;
  } catch {
    return false;
  }
}

export async function latestRelease(api: string): Promise<Release> {
  const r = await fetch(api, { headers: HEADERS }).catch(() => null);
  // Without an account GitHub allows 60 requests an hour per network, then answers 403 or 429
  if (r?.status === 403 || r?.status === 429) throw new UpdateError("limited", "GitHub is getting too many requests from this network.");
  if (!r?.ok) throw offline();
  const j = (await r.json().catch(() => null)) as { tag_name?: string; html_url?: string; assets?: Array<{ name: string; browser_download_url: string }> } | null;
  if (!j?.tag_name) throw offline();
  const name = assetName();
  const url = (n: string) => {
    const u = j.assets?.find((a) => a.name === n)?.browser_download_url;
    return u && trusted(u, api) ? u : undefined;
  };
  const file = name ? url(name) : undefined;
  const sum = name ? url(`${name}.sha256`) : undefined;
  return { version: j.tag_name.replace(/^v/, ""), page: j.html_url ?? "", asset: file && sum ? { url: file, sha256Url: sum } : null };
}

// Streams the file to dest and checks it against the published SHA-256; a bad file never stays
export async function download(url: string, sha256Url: string, dest: string): Promise<void> {
  const s = await fetch(sha256Url, { headers: HEADERS }).catch(() => null);
  if (!s?.ok) throw offline();
  // A checksum line is under 200 bytes: anything much bigger is not one
  const badSum = () => new UpdateError("broken", "The checksum file is not valid.");
  if (Number(s.headers.get("content-length") ?? 0) > 1024) throw badSum();
  const text = await s.text();
  if (text.length > 1024) throw badSum();
  const want = text.trim().split(/\s+/)[0].toLowerCase();
  const r = await fetch(url, { headers: HEADERS }).catch(() => null);
  if (!r?.ok || !r.body) throw offline();
  const hash = createHash("sha256");
  let size = 0;
  const count = new Transform({
    transform(chunk: Buffer, _enc, done) {
      size += chunk.length;
      if (size > MAX_BYTES) return done(new UpdateError("broken", "The download is too large."));
      hash.update(chunk);
      done(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(r.body as import("node:stream/web").ReadableStream), count, createWriteStream(dest));
  } catch (e) {
    await fs.rm(dest, { force: true });
    throw e instanceof UpdateError ? e : offline();
  }
  if (hash.digest("hex") !== want) {
    await fs.rm(dest, { force: true });
    throw new UpdateError("broken", "The downloaded file is damaged.");
  }
}

// What a Recall file says it is; null when it does not start
export function versionOf(exe: string): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(exe, ["--version"], { timeout: 15000, windowsHide: true }, (err, out) => resolve(err ? null : String(out).trim() || null));
  });
}

// A new name every time: an older .old can still be in use by an AI app on Windows
export const oldName = (target: string) => `${target}.${Date.now()}-${randomBytes(3).toString("hex")}.old`;

// Puts file in place of target. A running exe cannot be overwritten on Windows, but it can be renamed
export async function swapIn(file: string, target: string): Promise<void> {
  const old = oldName(target);
  const had = await fs.rename(target, old).then(() => true, () => false);
  try {
    await fs.rename(file, target);
  } catch (e) {
    // Put the working copy back, or every app would point at a missing file
    if (had) await fs.rename(old, target).catch(() => undefined);
    throw e;
  }
  if (process.platform !== "win32") await fs.chmod(target, 0o755);
}

// Old copies still in use stay until the next time
export async function cleanOld(dir: string): Promise<void> {
  const names = await fs.readdir(dir).catch(() => [] as string[]);
  await Promise.all(names.filter((n) => n.endsWith(".old")).map((n) => fs.rm(path.join(dir, n), { force: true }).catch(() => undefined)));
}

export interface UpdateState {
  current: string;
  // Newest version found, only when it is newer than this one
  latest: string | null;
  // Release page, for "What's new"
  page: string | null;
  canInstall: boolean;
  step: "idle" | "checking" | "downloading" | "verifying" | "ready" | "restarting";
  // Last install failure only: a failed automatic check stays quiet
  error: { code: "broken" | "failed"; message: string } | null;
  updatedFrom: string | null;
  // "Not now" was pressed: the page shows no countdown
  postponed: boolean;
}

export interface UpdaterOptions {
  api: string;
  current: string;
  // The installed copy on the single-file build; null elsewhere, which only shows a notice
  target: string | null;
  mode: () => Promise<"auto" | "notify" | "off">;
  restart: () => Promise<void>;
  // Resolves when no other dashboard operation is running
  idle: () => Promise<void>;
  run?: (exe: string) => Promise<string | null>;
  updatedFrom?: string | null;
}

const DAY = 24 * 60 * 60 * 1000;
// A page polls every 30 s, so one silent for this long is closed
const PAGE_GONE = 75 * 1000;

export class Updater {
  private found: Release | null = null;
  private step: UpdateState["step"] = "idle";
  private error: UpdateState["error"] = null;
  private failed: string | null = null;
  private lastSeen = 0;
  private postponed = false;

  constructor(private o: UpdaterOptions) {}

  state(): UpdateState {
    return {
      current: this.o.current,
      latest: this.found?.version ?? null,
      page: this.found?.page ?? null,
      canInstall: !!this.o.target && !!this.found?.asset,
      step: this.step,
      error: this.error,
      updatedFrom: this.o.updatedFrom ?? null,
      postponed: this.postponed,
    };
  }

  seen() {
    this.lastSeen = Date.now();
  }

  private pageOpen() {
    return Date.now() - this.lastSeen < PAGE_GONE;
  }

  async check(): Promise<UpdateState> {
    const idle = this.step === "idle";
    if (idle) this.step = "checking";
    try {
      const r = await latestRelease(this.o.api);
      this.found = newer(r.version, this.o.current) ? r : null;
    } finally {
      // An apply may have started meanwhile: only undo our own step
      if (idle && this.step === "checking") this.step = "idle";
    }
    return this.state();
  }

  // wait: leave the restart to the open page, which shows its countdown first
  async apply({ wait }: { wait: boolean }): Promise<UpdateState> {
    if (this.step !== "idle" && this.step !== "checking") return this.state();
    const r = this.found;
    const target = this.o.target;
    if (!target || !r?.asset) throw new UpdateError("failed", "Nothing to install.");
    const fresh = `${target}.new`;
    this.error = null;
    try {
      this.step = "downloading";
      await download(r.asset.url, r.asset.sha256Url, fresh);
      this.step = "verifying";
      if (process.platform !== "win32") await fs.chmod(fresh, 0o755);
      if ((await (this.o.run ?? versionOf)(fresh)) !== r.version) throw new UpdateError("broken", "The new version does not start.");
      await swapIn(fresh, target);
      await cleanOld(path.dirname(target));
    } catch (e) {
      await fs.rm(fresh, { force: true }).catch(() => undefined);
      this.failed = r.version;
      this.error = { code: e instanceof UpdateError && e.code === "broken" ? "broken" : "failed", message: (e as Error).message };
      this.step = "idle";
      throw e;
    }
    if (wait && this.pageOpen()) {
      this.step = "ready";
      this.watch();
    } else await this.restart();
    return this.state();
  }

  async restartNow(): Promise<void> {
    if (this.step === "restarting") return;
    if (this.step !== "ready") throw new UpdateError("failed", "Nothing to restart.");
    await this.restart();
  }

  // The new file is already in place, so the next start runs it anyway
  later() {
    this.postponed = true;
  }

  // Marked before the wait, so a second call (countdown and click together) finds it taken
  private async restart() {
    if (this.step === "restarting") return;
    this.step = "restarting";
    await this.o.idle();
    await this.o.restart();
  }

  // The page drives the countdown; if it goes away before, restart without it
  private watch() {
    setTimeout(() => {
      if (this.step !== "ready" || this.postponed) return;
      if (this.pageOpen()) this.watch();
      else void this.restart().catch(() => undefined);
    }, 15000).unref();
  }

  async tick(): Promise<void> {
    const mode = await this.o.mode();
    if (mode === "off" || this.step !== "idle") return;
    await this.check().catch(() => undefined);
    const s = this.state();
    if (mode === "auto" && s.canInstall && s.latest && s.latest !== this.failed) await this.apply({ wait: true }).catch(() => undefined);
  }

  start() {
    void this.tick();
    setInterval(() => void this.tick(), DAY).unref();
  }
}
