#!/usr/bin/env node
// Strict 100% Zero-Dependency Verification Gate for GS Code.
// O(N) line-by-line scanner (zero catastrophic regex backtracking).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));

const deps = Object.keys(pkg.dependencies ?? {});
const devDeps = Object.keys(pkg.devDependencies ?? {});
const optDeps = Object.keys(pkg.optionalDependencies ?? {});

const dirs = ["src", "scripts", "test", "examples", "integration"];
const staticExternal = [];
const dynamicExternal = [];

const staticFromRe = /^\s*(?:import|export)\b[^"']*?\bfrom\s+["']([^"']+)["']/;
const staticBareRe = /^\s*import\s+["']([^"']+)["']/;
const dynamicImportRe = /(?:import\(\s*["']([^"']+)["']\s*\)|(?:require|_tsRequire)(?:\.resolve)?\(\s*["']([^"']+)["']\s*\))/g;

function isExternalSpec(spec) {
  if (!spec) return false;
  if (spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("node:") || spec.startsWith("file:")) return false;
  if (spec.includes("+") || spec.includes(" ") || spec.includes("\n")) return false;
  return /^[a-zA-Z0-9@_][a-zA-Z0-9@._/-]*$/.test(spec);
}

function walk(dir) {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (/\.(mjs|js|cjs)$/.test(e.name)) {
      const rel = path.relative(root, full);
      const lines = readFileSync(full, "utf8").split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const m1 = line.match(staticFromRe) || line.match(staticBareRe);
        if (m1 && isExternalSpec(m1[1])) {
          staticExternal.push({ file: rel, line: i + 1, spec: m1[1] });
        }
        dynamicImportRe.lastIndex = 0;
        let m2;
        while ((m2 = dynamicImportRe.exec(line))) {
          const spec = m2[1] || m2[2];
          if (!isExternalSpec(spec)) continue;
          if (spec === "spec" || spec === "mod" || spec === "fixture") continue;
          dynamicExternal.push({ file: rel, line: i + 1, spec });
        }
      }
    }
  }
}

for (const d of dirs) walk(path.join(root, d));

const ALLOWED_OPTIONAL_DYNAMIC = new Set(["z3-solver", "typescript", "vscode"]);
const unexpectedDynamic = dynamicExternal.filter((x) => !ALLOWED_OPTIONAL_DYNAMIC.has(x.spec));

const report = {
  schema: "gs-code/zero-dependency-audit-v1",
  packageJson: {
    dependencies: deps,
    devDependencies: devDeps,
    optionalDependencies: optDeps,
    zeroDeps: deps.length === 0 && devDeps.length === 0 && optDeps.length === 0,
  },
  staticExternalImports: staticExternal,
  optionalDynamicReferences: dynamicExternal,
  unexpectedDynamicReferences: unexpectedDynamic,
  ok: deps.length === 0 && devDeps.length === 0 && optDeps.length === 0 && staticExternal.length === 0 && unexpectedDynamic.length === 0,
};

console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
