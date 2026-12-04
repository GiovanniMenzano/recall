// Builds recall.mcpb for Claude Desktop: the compiled code, the manifest and only the production
// dependencies, zipped by the official mcpb tool. Run with: npm run pack:mcpb
import { execSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const stage = path.join(root, "build", "mcpb");
const run = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: "inherit" });

const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const manifest = JSON.parse(readFileSync(path.join(root, "manifest.json"), "utf8"));
if (manifest.version !== pkg.version) {
  console.error(`manifest.json says ${manifest.version} but package.json says ${pkg.version}: make them match first.`);
  process.exit(1);
}

run("npm run build");
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
cpSync(path.join(root, "dist"), path.join(stage, "dist"), { recursive: true });
for (const f of ["manifest.json", "LICENSE", "README.md", "package-lock.json"]) cpSync(path.join(root, f), path.join(stage, f));
// Only what the bundle needs to run: no dev dependencies, no scripts
const { devDependencies, scripts, ...lean } = pkg;
writeFileSync(path.join(stage, "package.json"), JSON.stringify(lean, null, 2) + "\n");
run("npm ci --omit=dev --ignore-scripts --no-audit --no-fund", stage);

const out = path.join(root, "build", `recall-${pkg.version}.mcpb`);
run(`npx mcpb pack "${stage}" "${out}"`);
console.log(`\nDone: ${out}`);
