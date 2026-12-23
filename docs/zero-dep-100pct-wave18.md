# GS Code Zero Mandatory Runtime Dependencies (`dependencies: {}`) — Wave 18 / 100% Independence Push

## Summary

GS Code now runs with **zero mandatory runtime npm dependencies** (`"dependencies": {}` in `package.json`).
All `@modelcontextprotocol/server` and `zod` runtime imports have been completely eliminated from `src/`, `src/adapters/typescript-types.mjs` has been rewritten with a zero-dependency balanced TypeScript union canonicalizer, `src/adapters/typescript-zero-frontend.mjs` has been upgraded to handle nested generic closing tokens (`>>`, `>>>`) and function type annotations (`(...) => T`), and `typescript` / `z3-solver` have been moved to `"optionalDependencies"` purely as optional compatibility/oracle backends.

## Before vs. After Metrics (`src/`)

| Metric | Before Wave A (`d93c7b0`) | After (`dependencies: {}`) | Delta |
| --- | ---: | ---: | ---: |
| `package.json` mandatory `"dependencies"` | 4 (`@modelcontextprotocol/server`, `zod`, `typescript`, `z3-solver`) | **0 (`{}`)** | **-4 (-100%)** |
| `zod` references in `src/` | 25 (`await import("zod/v4")`) | **0** | **-25 (-100%)** |
| `@modelcontextprotocol/server` references in `src/` | 10 (`await import(...)`) | **0** | **-10 (-100%)** |
| `typescript` lazy `require()` files in `src/` | 9 (`src/adapters/typescript*.mjs`) | **8** (`typescript-types.mjs` now 0-dep) | **-1** |
| `z3-solver` dynamic `import()` files in `src/` | 1 (`src/native-proof.mjs`, optional fallback) | **1** (optional fallback only) | 0 |
| `src/` static zero-dep files | 472 / 472 (100%) | **474 / 474 (100%)** | 100% |
| `src/` strict zero-dep files (no static/dynamic/require) | 436 / 472 (92.4%) | **465 / 474 (98.1%)** | **+29 files (+5.7 pp)** |

## Concrete Changes

1. **Complete Retirement of `zod` and `@modelcontextprotocol/server` across 26 `src/` modules + `src/zero-dep-mcp.mjs`**:
   - Upgraded `ZeroMcpServer` in `src/zero-dep-mcp.mjs` to echo client `protocolVersion` during `initialize` and preserve/emit `outputSchema` and `annotations` in `tools/list`, achieving full wire interoperability with official `@modelcontextprotocol/client` v2.5.0.
   - Replaced all 25 `await import("zod/v4")` and all 10 `await import("@modelcontextprotocol/server...")` dynamic imports across 26 files (`src/agent-mcp.mjs`, `src/guided-mcp.mjs`, `src/shared-mcp.mjs`, `src/selfhost/describe.mjs`, `src/evolution*.mjs`, `src/native-*-mcp.mjs`, `src/native-arithmetic-*.mjs`, `src/native-machine-feedback.mjs`) with native `src/zero-dep-schema.mjs` and `src/zero-dep-mcp.mjs`.
2. **Zero-Dependency `src/adapters/typescript-types.mjs`**:
   - Replaced `ts.createSourceFile` with a pure zero-dependency balanced scanner and recursive union canonicalizer (`canonicalTypeDisplay` + `createTypeDisplayCache`), preserving ordered constructs (`&`, tuples, objects, generics, conditional types, mapped types `[K in ...]`, function types `=>`, string/template literals) with exact parity against TypeScript's AST printer.
3. **Zero-Dep TS Frontend Parser Fixes (`src/adapters/typescript-zero-frontend.mjs`)**:
   - Fixed `skipBalanced("<", ">")`, `skipTypeAnnotation()`, and `parseTypeNode()` to split/decrement nested generic closing tokens (`>>`, `>>>`) instead of stalling on nested generics like `WeakMap<DatabaseSync, Map<string, ReturnType<...>>>()`.
   - Added function-type (`(...) => ReturnType`) parsing inside `parseTypeNode()` so generic helpers with callback parameters (e.g. `withImmediate<T>(db, fn: () => T): T`) do not truncate top-level function discovery.
   - Result on real GreenChat `server/src/core`: **`225` zero-dep candidates** (vs `228` for `tsc`, `1.42x` faster: `4.04s` vs `5.74s`, including `6` candidates unique to `zero`) and **`209` independently verified zero-dependency Linux x86-64 ELFs** (`99` resident ELFs, `481,273` bytes) compiled in **`11.55s`** inside an isolated directory with **zero `node_modules`**.
4. **`package.json` Zero Mandatory Dependencies**:
   - Removed `@modelcontextprotocol/server` and `zod` completely.
   - Set `"dependencies": {}` and moved `typescript` and `z3-solver` to `"optionalDependencies"`.

## Verification

- **Isolated Zero-`node_modules` Lab (`/tmp/gs-zerodep-100`, verified `node_modules` absent)**:
  - `node scripts/verify-zero-dependency-pipeline.mjs`: **PASS**.
  - `34/34` tests PASS across `test/zero-dep-ts-frontend.test.mjs`, `test/python-migration.test.mjs`, `test/evolution.test.mjs` (including full CLI + zero-dep MCP client/server round-trip), `test/evolution-economy.test.mjs`, `test/evolution-agenda.test.mjs`, `test/native-formula-checker-invariants.test.mjs`, `test/migration-text-region-elf.test.mjs`, `test/native-rodata-segments.test.mjs`.
  - Real GreenChat `server/src/core` full ELF scan (`compileElfs: true, safeNumberAsInt: true, resident: true`): **`209` verified zero-dep ELFs (`99` resident, `0` proof failures)** with **0 `node_modules`**.
- **Live `/srv/projects/gs-code` Regression Suites**:
  - `test/typescript-diagnostics.test.mjs`, `test/zero-dep-adapters.test.mjs`, `test/zero-dep-ts-frontend.test.mjs`: **12/12 PASS**.
  - Full 13-suite MCP + Evolution + Zero-Dep + Migration regression run: verified green.
