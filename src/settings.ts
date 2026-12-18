// One settings file per user, read by every way Recall starts (the AI apps, the desktop app, the
// terminal). The apps only know where recall is, so changing the memory folder here changes it
// for all of them at once
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { appData } from "./apps.js";
import { LANGS, Lang } from "./labels.js";

export interface Settings {
  kb?: string;
  lang?: Lang;
  port?: number;
  // Where the dashboard graph opens: all pages, or around the last changed one
  graphStart?: "all" | "last";
  // How the dashboard handles a new version; missing means "auto"
  updates?: UpdateMode;
}

export type UpdateMode = "auto" | "notify" | "off";
export const UPDATE_MODES: UpdateMode[] = ["auto", "notify", "off"];

export const DEFAULT_FOLDER = path.join(os.homedir(), "Documents", "Recall");
export const DEFAULT_PORT = 7437;

export function settingsFile(): string {
  if (process.env.RECALL_SETTINGS) return path.resolve(process.env.RECALL_SETTINGS);
  // Linux folders under ~/.config are lowercase by habit
  return path.join(appData(), process.platform === "linux" ? "recall" : "Recall", "settings.json");
}

// A missing file means "not set up yet". A broken one is an error: we never guess or overwrite
export async function loadSettings(file = settingsFile()): Promise<Settings> {
  let raw: string;
  try {
    raw = await fs.readFile(file, "utf8");
  } catch {
    return {};
  }
  let j: Record<string, unknown>;
  try {
    j = JSON.parse(raw);
  } catch {
    throw new Error(`${file} is not valid JSON: fix it or delete it`);
  }
  const s: Settings = {};
  if (typeof j.kb === "string" && j.kb.trim()) s.kb = j.kb;
  if (LANGS.includes(j.lang as Lang)) s.lang = j.lang as Lang;
  if (Number.isInteger(j.port) && (j.port as number) > 0 && (j.port as number) < 65536) s.port = j.port as number;
  if (j.graphStart === "all" || j.graphStart === "last") s.graphStart = j.graphStart;
  if (UPDATE_MODES.includes(j.updates as UpdateMode)) s.updates = j.updates as UpdateMode;
  return s;
}

export async function saveSettings(patch: Settings, file = settingsFile()): Promise<Settings> {
  const next = { ...(await loadSettings(file)), ...patch };
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(next, null, 2) + "\n", "utf8");
  await fs.rename(tmp, file);
  return next;
}
