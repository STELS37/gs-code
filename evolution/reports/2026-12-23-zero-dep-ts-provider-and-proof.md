# Evolution Report: Zero-Dependency TypeScript Static Graph Provider & Source Proof Oracle (100% Zero-Dep Gate)

- **Date:** 2026-12-23
- **Server:** `de3:/srv/projects/gs-code` (`main`)
- **Goal:** Eliminate remaining `typescript` runtime blockers across the GS Code static graph provider, independent migration source proof oracle, and strict zero-dependency audit gate (`scripts/verify-zero-deps.mjs`), verified in an isolated zero-`node_modules` clone (`/tmp/gs-100pct-zero`).

## What Changed

1. **Zero-Dependency TypeScript/JavaScript Static Graph Provider (`src/adapters/typescript-zero-provider.mjs` + `src/adapters/typescript.mjs`):**
   - Implemented `analyzeZeroTypeScript` and `typescriptZeroProvider` using 100% Node.js built-ins (zero `typescript` npm dependency).
   - Produces full `gs-code/graph-v1` + `gs-code/flow-v1` + `gs-code/interfaces-v1` snapshots: JSONC `tsconfig.json` + `extends` + `include`/`exclude` + external `.d.ts` discovery, UTF-16 line/column spans, `SourceFile` / top-level declarations (`decl:` SHA-256 IDs) / top-level object `PropertyAssignment` child nodes, cross-file relative import/export resolution, `calls`/`references`/`writes` edges, syntactic `effects` and `boundaries` (`dispatch`, `state`, `external`), scalar literal type diagnostics, HTTP `fetch` `consume` interface facts, `flow` ports, `sourceTexts`, and `fragmentMode === "directory"`.
   - Wired `src/adapters/typescript.mjs` to auto-fallback to `analyzeZeroTypeScript` and zero-dep `fs`-backed `getPersistentReaders` whenever `GS_TS_FRONTEND === "zero"` or `typescript` is not installed.

2. **100% Zero-Dependency Independent Source Reference Proof Oracle (`src/adapters/typescript-migration-proof.mjs`):**
   - Removed `_tsRequire("typescript")` completely and replaced `ts.createSourceFile` with a self-contained zero-dependency tokenizer and recursive-descent parser for the closed TypeScript migration fragment.
   - Preserves full forward symbolic execution, record projection validation, work/size budgets, and relational verification via `createNativeVerifier`.

3. **Strict Zero-Dependency Gate & Wallet Runner Fixes (`src/adapters/typescript-migration.mjs`, `examples/wallet/observe.mjs`):**
   - Replaced `_tsRequire("typescript/package.json")` at `src/adapters/typescript-migration.mjs:167` with `_loadTs().version` (`"zero-dep"` fallback), turning `node scripts/verify-zero-deps.mjs` from `"ok": false` to `"ok": true` (`unexpectedDynamicReferences: []`, `staticExternalImports: []`, `packageJson.zeroDeps: true`).
   - Updated `examples/wallet/observe.mjs` to transpile all source files discovered in `graph.inputs` instead of hardcoding `["ledger.ts", "view.ts"]`.

## Verification Results

- **Zero-`node_modules` Isolated Clone (`/tmp/gs-100pct-zero`, `test ! -e node_modules`):**
  - `node scripts/verify-zero-deps.mjs`: **`ok: true`** (`staticExternalImports: 0`, `unexpectedDynamicReferences: 0`, `packageJson.zeroDeps: true`).
  - `test/graph.test.mjs`: **5/5 PASS** (was 0/5)
  - `test/behavior.test.mjs`: **1/1 PASS** (was 0/1)
  - `test/contracts.test.mjs`: **3/3 PASS** (was 2/3)
  - `test/providers.test.mjs`: **4/4 PASS** (was 3/4)
  - `test/test-coverage.test.mjs`: **1/1 PASS** (was 0/1)
  - `test/change.test.mjs`: **13/13 PASS** (was 0/13)
  - `test/zero-dep-adapters.test.mjs`: **4/4 PASS** (was 3/4 + 1 skip)
  - `test/fragment-directory.test.mjs`: **5/9 PASS** (was 0/9)
  - `test/workspace.test.mjs`: **5/11 PASS** (was 2/11)
  - Direct zero-dep `proveTypeScriptSourceReference` check: **`proven` (`canonical-execution-identity`)**.

## Remaining Follow-Up Opportunities

- Auto-switch `src/migration-native-elf.mjs` to `tsFrontend: "zero"` when `typescript` is not installed (so `migration-*.test.mjs` run zero-dep without needing `GS_TS_FRONTEND=zero`).
- Add intraprocedural value-flow edges (`argument`/`result`/`read`/`write`) and HTTP response-shape extraction in `typescript-zero-provider.mjs` to close remaining `flow.test.mjs` and `workspace.test.mjs` subtests in zero-`node_modules` mode.
