# Zero-Dependency Milestone (Wave 18 — `GS-W17-ZERO-TS` Progress)

## Summary
Completed a major technological-independence milestone removing runtime npm dependencies from core module identity, zero-dependency MCP schema validation, and the TypeScript-to-GS-IR migration pipeline — verified inside an isolated **zero-`node_modules`** environment (`/tmp/gs-zerodep-lab`).

## Implemented Changes

1. **Zero-Dep Core Module Identity (`src/native-module-identity.mjs`)**
   - Eliminated `require("typescript")` from `src/native-module-identity.mjs` by promoting the pure JS lexical/module-graph scanner.
   - **Differential parity**: 100% exact identity match across all **445** modules in GS Code's `src/` closure (`exactIdentityMatch: true`, `mismatchesCount: 0`).
   - **Speedup**: Closure computation `9,919.2 ms -> 4,617.8 ms` (**2.15x**); `test/native-formula-checker-invariants.test.mjs` + `test/evolution-economy.test.mjs` wall-clock `18.1s -> 3.48s` (**5.2x**).

2. **Zero-Dep Schema Compatibility Fix (`src/zero-dep-schema.mjs`)**
   - Zero-`node_modules` import audit caught a crash in `src/native-mcp.mjs`: `z.array(...).length is not a function`.
   - Added `length(n)` and `nonempty()` to `ArraySchema`.
   - Verified **14/14** core & MCP modules (`zero-dep-mcp`, `guided-mcp`, `native-mcp`, `agent-mcp`, `evolution-mcp`, `native-state-mcp`, `native-relations-mcp`, `native-physical-mcp`, `native-tensor-mcp`, `native-language-model-mcp`, `shared-mcp`, `native-zero-cli`, `native-module-identity`, `evolution`) import cleanly with **0 `node_modules`**.
   - Verified `src/native-zero-cli.mjs mcp` JSON-RPC `initialize` + `tools/list` with **0 `node_modules`**.

3. **Zero-Dep Native TypeScript-Subset Frontend (`src/adapters/typescript-zero-frontend.mjs`)**
   - Implemented a standalone zero-dependency TypeScript-subset lexer, recursive-descent parser (with graceful top-level statement error recovery), GS IR lowerer, and Node.js built-in `stripTypeScriptTypes` transpiler (`node:module`, Node v22.23.5).
   - Supports scalar/bigint/safe-int/bool/text/ints types, string-literal unions, `number | bigint` unions, default parameter type inference, record/interface parameters + destructuring, leading throw-guard precondition extraction (`requires`), `if`/`else`, `switch`, ternary, template literals, `typeof`, `Math.min/max/abs/trunc/floor/ceil/round`, `Number.isSafeInteger/isInteger/isFinite`, `BigInt/Number/Boolean`, and same-module pure helper calls.
   - Wired into `src/migration-native-elf.mjs` and `src/migration-elf-scanner.mjs` via `tsFrontend = "auto" | "zero" | "tsc"` (env `GS_TS_FRONTEND`): automatically activates `"zero"` when `typescript` npm package is absent.
   - Updated `scripts/verify-zero-dependency-pipeline.mjs` to use `tsFrontend: "zero"`.

4. **Honest Zero-Dependency Boundary Audit (`src/native-zero-cli.mjs`)**
   - Upgraded `auditZeroDepBoundary()` to track not only static `import`/`export` (`zeroDepFiles: 472/472 = 100%`), but also dynamic `import(...)` (`dynamicExternalFiles`) and lazy `require(...)` (`requireExternalFiles`), plus `strictZeroDepFiles` (`436/472 = 92.4%`).

## Verification Results (Zero-`node_modules` Lab + Live Repo)

- **`scripts/verify-zero-dependency-pipeline.mjs` with ZERO `node_modules`**: **100% PASS** (`2.3s`):
  - Audited `gs-native-linux.elf` + Preview 14 5-stage toolchain (`gs-builder`, `gs-resolver`, `gs-projector`, `gs-emitter`, `gs-linker`): all `ET_EXEC`, `hasInterp: false`, `hasDynamic: false`, `zeroDependency: true`.
  - Compiled TS (`escrow.ts#feeBps`, `clamp.ts#clampScore`) and Python (`delta.py#abs_delta`) through `gs-native-linux.elf` in empty `PATH=""` and passed **9/9** real x86-64 CPU checks.
- **Real GreenChat Core (`/srv/projects/green_chat/server/src/core`, 295 `.ts` files, 2,893 functions) with ZERO `node_modules` (`tsFrontend: "zero"`)**:
  - **0 parse errors** across all 295 real TypeScript files.
  - **145 independently verified zero-dependency Linux x86-64 ELFs** (`149,892 B` total, `proofFailed: 0`, `29.8s` total end-to-end).
  - Differential lowering parity vs full `typescript` compiler: **160** zero-dep lowered (`156/185 = 84.3%` overlap + **4** functions lowered beyond `tsc`).
- **Regression suite**: `test/zero-dep-ts-frontend.test.mjs`, `test/zero-dep-adapters.test.mjs`, `test/migration-text-region-elf.test.mjs`, `test/native-rodata-segments.test.mjs`, `test/native-formula-checker-invariants.test.mjs`, `test/evolution-economy.test.mjs` — all PASS.

## Remaining External References (Next Targets for `GS-W17-ZERO-TS`)
- **Static imports**: `0 / 472` files (`100%` clean).
- **Lazy `require("typescript")`**: `9` files under `src/adapters/typescript*.mjs` (retained as optional compatibility fallback when `node_modules` is present).
- **Dynamic `import(...)` (all have zero-dep fallbacks)**: `zod` (`25` files → `src/zero-dep-schema.mjs`), `@modelcontextprotocol/server` (`10` files → `src/zero-dep-mcp.mjs`), `z3-solver` (`1` file: `src/native-proof.mjs`, optional).
- **Known gap in `typescript-zero-frontend.mjs` vs `tsc` on GreenChat** (29 `tsc`-only functions): `unsupported-expression-statement` (15), `unsupported-call` (4), `unsupported-return-type` (2), `unsupported-statement:throw` (2), plus cross-file type alias resolution (1).
- **Pre-existing observation (untouched, compiler lane)**: `test/native-zero-dependency-audit.test.mjs` test #13 (`scripts/gs-selfhost-bootstrap.sh`) exits with code `3` due to `--geo 262144,131072,0` vs Wave 17/18 builder geometry; left for the compiler lane (`src/selfhost/*`, `src/generated/*`).
