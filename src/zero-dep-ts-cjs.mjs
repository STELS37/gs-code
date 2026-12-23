// Zero-dependency TypeScript-to-CommonJS transpiler built exclusively on Node 22's
// native `stripTypeScriptTypes` (no external `typescript` package required).
import { stripTypeScriptTypes } from "node:module";

function stripCommentsAndStringsForTopLevel(src) {
  // Helper only used when we need balanced scanning; for line/statement ESM transforms
  // we operate on top-level import/export declarations produced after type stripping.
  return src;
}

function parseImportClause(clause, mod) {
  const trimmed = clause.trim();
  if (!trimmed) return `require(${mod});`;
  // import * as ns from "mod"
  const starM = trimmed.match(/^\*\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*)$/);
  if (starM) return `const ${starM[1]} = require(${mod});`;
  // import def, { a, b as c } from "mod"
  const defNamedM = trimmed.match(/^([A-Za-z_$][A-Za-z0-9_$]*)\s*,\s*\{([\s\S]*)\}$/);
  if (defNamedM) {
    const tmp = `__imp_${Math.random().toString(36).slice(2, 8)}`;
    const named = defNamedM[2].trim().replace(/\s+as\s+/g, ": ");
    return `const ${tmp} = require(${mod}); const ${defNamedM[1]} = ${tmp}.default ?? ${tmp}; const { ${named} } = ${tmp};`;
  }
  // import def, * as ns from "mod"
  const defStarM = trimmed.match(/^([A-Za-z_$][A-Za-z0-9_$]*)\s*,\s*\*\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*)$/);
  if (defStarM) {
    return `const ${defStarM[2]} = require(${mod}); const ${defStarM[1]} = ${defStarM[2]}.default ?? ${defStarM[2]};`;
  }
  // import { a, b as c } from "mod"
  const namedM = trimmed.match(/^\{([\s\S]*)\}$/);
  if (namedM) {
    const inner = namedM[1]
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !s.startsWith("type "))
      .map((s) => s.replace(/\s+as\s+/g, ": "))
      .join(", ");
    if (!inner) return "";
    return `const { ${inner} } = require(${mod});`;
  }
  // import def from "mod"
  const defM = trimmed.match(/^([A-Za-z_$][A-Za-z0-9_$]*)$/);
  if (defM) {
    const tmp = `__imp_${Math.random().toString(36).slice(2, 8)}`;
    return `const ${tmp} = require(${mod}); const ${defM[1]} = ${tmp}.default ?? ${tmp};`;
  }
  return `require(${mod});`;
}

export function esmToCommonJS(js) {
  const exportedNames = [];
  let out = js;

  // 1. Bare side-effect imports: import "mod";
  out = out.replace(/^([ \t]*)import\s+(["'][^"']+["'])\s*;?/gm, (_, indent, mod) => `${indent}require(${mod});`);

  // 2. Standard imports (single or multi-line): import ... from "mod";
  out = out.replace(
    /^([ \t]*)import\s+([\s\S]*?)\s+from\s+(["'][^"']+["'])\s*;?/gm,
    (_, indent, clause, mod) => `${indent}${parseImportClause(clause, mod)}`,
  );

  // 3. Re-exports: export { a, b as c } from "mod";
  out = out.replace(
    /^([ \t]*)export\s+\{([\s\S]*?)\}\s+from\s+(["'][^"']+["'])\s*;?/gm,
    (_, indent, spec, mod) => {
      const tmp = `__reexp_${Math.random().toString(36).slice(2, 8)}`;
      const pairs = spec
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((s) => !s.startsWith("type "))
        .map((s) => {
          const m = s.match(/^([A-Za-z_$][A-Za-z0-9_$]*)\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*)$/);
          return m ? `exports.${m[2]} = ${tmp}.${m[1]};` : `exports.${s} = ${tmp}.${s};`;
        });
      if (!pairs.length) return "";
      return `${indent}const ${tmp} = require(${mod}); ${pairs.join(" ")}`;
    },
  );

  // 4. export * from "mod";
  out = out.replace(/^([ \t]*)export\s+\*\s+from\s+(["'][^"']+["'])\s*;?/gm, (_, indent, mod) => {
    return `${indent}Object.assign(exports, require(${mod}));`;
  });

  // 5. export default ...
  out = out.replace(/^([ \t]*)export\s+default\s+/gm, "$1exports.default = ");

  // 6. export [async] function name
  out = out.replace(
    /^([ \t]*)export\s+(async\s+)?function(\s*\*?\s*)([A-Za-z_$][A-Za-z0-9_$]*)/gm,
    (_, indent, asyncKw, star, name) => {
      exportedNames.push(name);
      return `${indent}${asyncKw ?? ""}function${star}${name}`;
    },
  );

  // 7. export class Name
  out = out.replace(/^([ \t]*)export\s+class\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm, (_, indent, name) => {
    exportedNames.push(name);
    return `${indent}class ${name}`;
  });

  // 8. export const/let/var name (handles simple identifier declarations)
  out = out.replace(
    /^([ \t]*)export\s+(const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm,
    (_, indent, kind, name) => {
      exportedNames.push(name);
      return `${indent}${kind} ${name}`;
    },
  );

  // 9. export { a, b as c };
  out = out.replace(/^([ \t]*)export\s+\{([\s\S]*?)\}\s*;?/gm, (_, indent, spec) => {
    const assigns = spec
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !s.startsWith("type "))
      .map((s) => {
        const m = s.match(/^([A-Za-z_$][A-Za-z0-9_$]*)\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*)$/);
        return m ? `exports.${m[2]} = ${m[1]};` : `exports.${s} = ${s};`;
      });
    return `${indent}${assigns.join(" ")}`;
  });

  const footer = exportedNames.length
    ? "\n" + exportedNames.map((n) => `exports.${n} = ${n};`).join("\n") + "\n"
    : "";
  return '"use strict";\nObject.defineProperty(exports, "__esModule", { value: true });\n' + out + footer;
}

export function transpileTsToCjs(source, options = {}) {
  const stripped = stripTypeScriptTypes(source, { mode: "transform", sourceUrl: options.fileName });
  const outputText = esmToCommonJS(stripped);
  return { outputText, diagnostics: [] };
}

export const transpileTsCompat = {
  ModuleKind: { CommonJS: 1, ESNext: 99, ES2022: 7 },
  ScriptTarget: { ES2022: 9, ESNext: 99 },
  DiagnosticCategory: { Warning: 0, Error: 1, Suggestion: 2, Message: 3 },
  transpileModule(source, opts = {}) {
    return transpileTsToCjs(source, { fileName: opts.fileName });
  },
};
