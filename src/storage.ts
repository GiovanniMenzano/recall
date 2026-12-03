// Where the files live. Everything above this layer works with relative paths like "wiki/home/home.md",
// so a cloud drive can replace the local folder without touching the memory rules.
import { promises as fs } from "node:fs";
import path from "node:path";

export interface Storage {
  // Shown to the model, e.g. the folder path
  readonly label: string;
  // Every file, as relative paths with forward slashes. Hidden folders are skipped, hidden files are not
  list(): Promise<string[]>;
  read(rel: string): Promise<string>;
  // Atomic: a crash never leaves half a file
  write(rel: string, content: string): Promise<void>;
  append(rel: string, text: string): Promise<void>;
  exists(rel: string): Promise<boolean>;
  // Both remove empty folders left behind
  move(from: string, to: string): Promise<void>;
  remove(rel: string): Promise<void>;
}

// Folders that are never part of the memory
const SKIP_DIRS = new Set(["node_modules", "graphify-out"]);

export class FolderStorage implements Storage {
  constructor(public readonly root: string) {}

  get label(): string {
    return this.root;
  }

  private abs(rel: string): string {
    return path.join(this.root, ...rel.split("/"));
  }

  async list(): Promise<string[]> {
    const out: string[] = [];
    const walk = async (dir: string, prefix: string) => {
      for (const e of await fs.readdir(dir, { withFileTypes: true })) {
        const rel = prefix + e.name;
        if (e.isDirectory()) {
          if (!e.name.startsWith(".") && !SKIP_DIRS.has(e.name)) await walk(path.join(dir, e.name), rel + "/");
        } else if (e.isFile() && !e.name.endsWith(".tmp")) out.push(rel);
      }
    };
    await walk(this.root, "");
    return out;
  }

  read(rel: string): Promise<string> {
    return fs.readFile(this.abs(rel), "utf8");
  }

  async write(rel: string, content: string): Promise<void> {
    const target = this.abs(rel);
    await fs.mkdir(path.dirname(target), { recursive: true });
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, content, "utf8");
    await fs.rename(tmp, target);
  }

  async append(rel: string, text: string): Promise<void> {
    const target = this.abs(rel);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.appendFile(target, text, "utf8");
  }

  async exists(rel: string): Promise<boolean> {
    try {
      await fs.access(this.abs(rel));
      return true;
    } catch {
      return false;
    }
  }

  async move(from: string, to: string): Promise<void> {
    if (await this.exists(to)) throw new Error(`${to} already exists`);
    const target = this.abs(to);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.rename(this.abs(from), target);
    await this.prune(path.dirname(this.abs(from)));
  }

  async remove(rel: string): Promise<void> {
    await fs.rm(this.abs(rel), { force: true });
    await this.prune(path.dirname(this.abs(rel)));
  }

  // Removes empty folders up to the root. A lone .gitkeep counts as empty: it only existed to keep the folder
  private async prune(dir: string): Promise<void> {
    while (path.resolve(dir) !== path.resolve(this.root)) {
      const left = await fs.readdir(dir).catch(() => null);
      if (left === null) return;
      if (left.length === 1 && left[0] === ".gitkeep") await fs.rm(path.join(dir, ".gitkeep"));
      else if (left.length) return;
      await fs.rmdir(dir);
      dir = path.dirname(dir);
    }
  }
}
