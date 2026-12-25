# Zero-Node Closure Classification (`src/**/*.mjs` & `scripts/*.mjs`)

> **SUPERSEDED (2026-12-25):** Historical snapshot. See [`ARCHITECTURE_LIVE.md`](ARCHITECTURE_LIVE.md) for current live `origin/main` metrics.

- **Base audit:** `GS-ZERO-NODE-SRC-AND-SCRIPTS-FULL-CLOSURE` (after Wave 7 `3b9ca294`, `src_generated_mjs=0`, `src_legacy_bridge_mjs=0`, `hot_node_calls=0`).
- **Active `scripts/*.mjs` (`2` — irreducible dev-only test harness):**
  - `scripts/run-tests.mjs` — invoked only by `package.json` (`"test": "node scripts/run-tests.mjs"`) and `test/test-runner.test.mjs`.
  - `scripts/stdio-fixture.mjs` — imported only by `test/*.test.mjs` (`StdioClientTransport` fixture).
  - Neither file is on any production/runtime/zero-node gate hot path (`hot_node_calls=0`).
- **`src/**/*.mjs` classification (`377` total; `0` in `src/generated/`, `0` legacy bridge):**
  - `355` in `src/` root, `14` in `src/adapters/`, `5` in `src/stdlib/`, `3` in `src/selfhost/`.
  - `349` referenced by gates/runtime/integration (`scripts/`, `integration/`, `tools/`, `apps/`, `selfhost-pure-gs/`).
  - `19` referenced solely by `test/`.
  - `9` referenced internally inside `src/` (`src/adapters/typescript-migration.mjs`, `src/adapters/typescript-zero-provider.mjs`, `src/agent-mcp.mjs`, `src/flow-model.mjs`, `src/fragment-impact.mjs`, `src/migration-host-bridge.mjs`, `src/shared-mcp.mjs`, `src/traversal.mjs`, `src/workspace.mjs`).
  - `0` completely unreferenced orphan files.
- **Symbol Store (`tools/gs-symbol-store/gs-symbol-store.sh`):**
  - Restored `GS_QUERY=PASS ... savings_pct=...% deps=...` stats format and `// DEPS_SIGNATURES` / `// TARGET_START` / `// TARGET_END` bundle markers in pure POSIX while preserving content-addressed `file_sha256`, `symbol_sha256`, `--json`, `--sha256`, and `kernel_elf_bytes`.
