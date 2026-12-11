// Changing the memory folder. A person who picks a new folder usually wants to take the memory
// along, so Recall can move it, but only into an empty folder: two memories are never mixed
import { promises as fs } from "node:fs";
import path from "node:path";

export type FolderState = "missing" | "empty" | "memory" | "other";

// What is in a folder, as far as Recall cares: nothing, a memory (it has index.md or pages in
// memory/ or wiki/), or files that are something else
export async function inspectFolder(folder: string): Promise<FolderState> {
  let entries: string[];
  try {
    entries = await fs.readdir(folder);
  } catch {
    return "missing";
  }
  const visible = entries.filter((e) => !e.startsWith("."));
  if (!visible.length) return "empty";
  if (visible.includes("index.md") || visible.includes("memory") || visible.includes("wiki")) return "memory";
  return "other";
}

async function count(dir: string): Promise<number> {
  let n = 0;
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    n += e.isDirectory() ? await count(path.join(dir, e.name)) : 1;
  }
  return n;
}

function inside(child: string, parent: string): boolean {
  const rel = path.relative(parent, child);
  return !rel || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

// Moves everything, hidden folders like .git included. Same disk: a rename. Other disk: copy,
// check that every file arrived, and only then delete the original
export async function moveMemory(from: string, to: string): Promise<number> {
  const src = path.resolve(from);
  const dst = path.resolve(to);
  if (inside(dst, src) || inside(src, dst)) throw new Error("The new folder cannot be inside the old one, or the other way round.");
  const state = await inspectFolder(dst);
  if (state !== "missing" && state !== "empty") throw new Error(`${dst} is not empty: pick an empty folder to move the memory into.`);
  const files = await count(src);

  if (state === "empty") await fs.rmdir(dst).catch(() => undefined);
  await fs.mkdir(path.dirname(dst), { recursive: true });
  try {
    await fs.rename(src, dst);
    return files;
  } catch {
    // Different disk, or a folder that cannot be renamed: fall back to copying
  }
  await fs.cp(src, dst, { recursive: true, errorOnExist: true, force: false });
  const copied = await count(dst);
  if (copied !== files) throw new Error(`Only ${copied} of ${files} files were copied to ${dst}. The original memory was left where it was.`);
  await fs.rm(src, { recursive: true, force: true });
  return files;
}
