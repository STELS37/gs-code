# Zero-Node Final Status (`GS-ZERO-NODE-SCRIPTS-AND-SRC-CLOSURE`)

> **SUPERSEDED (2026-12-25):** Historical snapshot. See [`ARCHITECTURE_LIVE.md`](ARCHITECTURE_LIVE.md) for current live `origin/main` metrics.

- **Date (UTC):** `2026-12-25`
- **Base:** `origin/main` above `68b83b62` (`e8327b1d`)
- **Hot-path Node invocations:** `hot_node_calls=0`
- **Active top-level `scripts/*.mjs`:** **`0`** (`active_scripts_mjs=0`)
- **Isolated dev-only JS test harness (`scripts/dev-js-tests/*.mjs`):** **`2`** (`dev_js_tests_mjs=2`)
- **Archived legacy scripts (`scripts/legacy-archive/*.mjs`):** **`118`** (`archived_scripts_mjs=118`)
- **`src/generated/*.mjs`:** **`0`** (`src_generated_mjs=0`)
- **`src/legacy-bridge/*.mjs`:** **`0`** (`src_legacy_bridge_mjs=0`)

## 1. Isolation of `scripts/dev-js-tests/*.mjs` (`2 -> 0` top-level `scripts/*.mjs`)

Both files formerly in `scripts/` root were strictly dev-only JS test harness utilities (`0` production/runtime/CI gate hot-path callers):

| File | Previous Path | Role | Updated References |
|---|---|---|---|
| `scripts/dev-js-tests/run-tests.mjs` | `scripts/run-tests.mjs` | Thin `node:child_process` launcher for `node --test` (`npm test`) | `package.json`, `test/test-runner.test.mjs` |
| `scripts/dev-js-tests/stdio-fixture.mjs` | `scripts/stdio-fixture.mjs` | Test-only `StdioClientTransport` isolation fixture (updated internal import to `../../src/zero-dep-mcp-client.mjs`) | `72` files in `test/*.test.mjs` |

They remain isolated under `scripts/dev-js-tests/` solely to keep legacy `node --test` suites functional without polluting top-level `scripts/` (`active_scripts_mjs=0`).

## 2. Full Audit of `src/**/*.mjs` (`377` files, `0` orphans)

Full cross-tree reference scan across `scripts/` (excluding `scripts/legacy-archive/`), `integration/`, `tools/`, `apps/`, `selfhost-pure-gs/`, `package.json`, `test/`, and `src/`:

| Category | Count | Details |
|---|---:|---|
| Active gate / runtime / integration referenced | `372` | Referenced by `scripts/`, `integration/`, `tools/`, `apps/`, `selfhost-pure-gs/`, or `package.json` (parity/hash/contract verification). |
| Test-only (`test/`) | `3` | `src/adapters/typescript-zero-frontend.mjs`, `src/selfhost/bootstrap-targets.mjs`, `src/selfhost/describe.mjs` |
| Internal `src/`-only | `2` | `src/adapters/typescript-migration.mjs`, `src/adapters/typescript-zero-provider.mjs` |
| Completely unreferenced orphans | `0` | Zero dead files to delete safely without breaking parity/contract/test suites. |
