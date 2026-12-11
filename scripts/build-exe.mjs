// Builds the single-file Recall for this system: build/exe/recall(.exe), with Node inside, so
// nobody has to install Node. It uses Node's own "single executable application" feature: the
// whole program is bundled into one script, which is then injected into a copy of node.
// Run with: npm run build:exe (CI runs it once per system)
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "build", "exe");
const win = process.platform === "win32";
const mac = process.platform === "darwin";
const exe = path.join(out, win ? "recall.exe" : "recall");
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: "inherit" });

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// 1. One CommonJS file with every dependency inside
await build({
  entryPoints: [path.join(root, "src", "index.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  target: `node${process.versions.node.split(".")[0]}`,
  outfile: path.join(out, "recall.cjs"),
  logLevel: "warning",
  // import.meta.url only serves the plain Node build, which finds its own script with it
  logOverride: { "empty-import-meta": "silent" },
});

// 2. The blob Node will run at start
const config = path.join(out, "sea-config.json");
writeFileSync(config, JSON.stringify({ main: path.join(out, "recall.cjs"), output: path.join(out, "sea-prep.blob"), disableExperimentalSEAWarning: true, useCodeCache: false }));
run(process.execPath, ["--experimental-sea-config", config]);

// 3. A copy of this node with the blob inside. On macOS the copy must lose node's signature
// before the change and get a local one after, or the system refuses to start it
copyFileSync(process.execPath, exe);
if (mac) run("codesign", ["--remove-signature", exe]);
const postject = path.join(root, "node_modules", "postject", "dist", "cli.js");
const inject = [postject, exe, "NODE_SEA_BLOB", path.join(out, "sea-prep.blob"), "--sentinel-fuse", "NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2"];
if (mac) inject.push("--macho-segment-name", "NODE_SEA");
run(process.execPath, inject);
if (mac) run("codesign", ["--sign", "-", exe]);

for (const f of ["recall.cjs", "sea-config.json", "sea-prep.blob"]) rmSync(path.join(out, f));
console.log(`\nDone: ${exe} (${Math.round(statSync(exe).size / 1e6)} MB)`);
