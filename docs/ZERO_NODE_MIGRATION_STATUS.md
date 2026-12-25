# Zero-Node Migration Status (`scripts/*.mjs`, `scripts/*.js`)

> **SUPERSEDED (2026-12-25):** Historical snapshot. See [`ARCHITECTURE_LIVE.md`](ARCHITECTURE_LIVE.md) for current live `origin/main` metrics.

Audit baseline: `origin/main` (`064f08bc`)

## Summary Counts

| Metric | Count |
| --- | ---: |
| Total active `scripts/*.mjs` + `scripts/*.js` | **5** |
| Active `.mjs` files | 5 |
| Archived deprecated `.mjs` (`scripts/legacy-archive/`) | **115** |
| `.js` files | 0 |
| `integration/native-bench-zero-libc/` harnesses (`manifest.tsv`) | **96** |
| `scripts/benchmark-native-*.mjs` covered by pure-GS ELF64 | **91 / 91 (100%)** |
| Covered by `integration/native-crypto-zero-libc/` | 0 |
| Covered by `scripts/*.sh` or `scripts/zero-libc-generators/` (active, `test/`-referenced) | 0 |
| C N-API / `tensor-cpu` addon or runtime bridges | 1 |
| Tooling / unique scripts (`.mjs`/`.js` outside bench, active) | 7 |
| Files referenced by `package.json` | 3 |
| Files referenced by `test/` | 10 |
| Files referenced by `.github/` | 1 |
| Non-benchmark files with zero live references | 10 |

## Category Breakdown

| Category | Count | Policy |
| --- | ---: | --- |
| `bench_covered` | 0 (91/91 covered, all archived in Waves 3–6) | Fully covered by `integration/native-bench-zero-libc/` (`scripts/gs bench`, 96/96 `det=true`). Safe to archive in Stage 2 after test/doc link cleanup. |
| `crypto_zero_libc_covered` | 0 | Covered by `integration/native-crypto-zero-libc/`. Keep until `test/`/`package.json` stop invoking them. |
| `posix_or_zlg_covered` | 0 | Shadowed by pure-POSIX `.sh` wrappers or `scripts/zero-libc-generators/`. Safe to retire once zero callers remain. |
| `napi_addon_or_tensor` | 1 | Tied to C N-API `tensor-cpu` / native tensor addon; keep while N-API bridge is active. |
| `tooling_unique_or_ref` | 0 | Build/verify/check scripts with unique logic or remaining shell/CI hooks; migrate incrementally to pure-GS ELF64 or `scripts/gs`. |
| `live_ref_keep` | 5 | Actively referenced by `test/`, `package.json`, or `.github/`; **do not delete** until callers migrate. |
| `unique_legacy` | 2 | Unreferenced or script-internal helpers holding unique logic; review individually before archiving. |

## Staged Safe Retirement Plan

1. **Stage 1 (Done):** 100% of `scripts/benchmark-native-*.mjs` (`91/91`) are backed by deterministic pure-GS zero-libc ELF64 harnesses in `integration/native-bench-zero-libc/` (`96` harnesses, `195/195 SHA256SUMS`, `scripts/gs bench` PASS).
2. **Stage 2 (Wave 1 done — 13 archived):** 13 zero-caller scripts moved to `scripts/legacy-archive/`. Remaining safe archival targets are unreferenced `bench_covered` and `posix_or_zlg_covered` scripts to `archive/legacy-scripts/` only after verifying `package.json`, `test/`, and `.github/` have zero live references.
3. **Stage 3 (Wave 2–3 done — `tooling_unique_or_ref=0`, `unique_legacy=2`):** Wave 2 archived both `tooling_unique_or_ref` verifiers (`verify-selfhost-merged-smoke.mjs`, `verify-zero-dependency-pipeline.mjs`). Wave 3 archived `calibrate-native-arithmetic.mjs` together with its only 3 callers (`benchmark-native-arithmetic-{cost,economy,feedback}.mjs`, already covered by pure-GS ELF64 harnesses). All 5 `build-native-*.mjs` (`datetime`, `network`, `postgres`, `scram`, `websocket`) are retained due to 15 live `test/*.test.mjs` imports.
4. **Stage 4 (Wave 4 done — `posix_or_zlg_covered=0`):** All 5 `build-native-{datetime,network,postgres,scram,websocket}.mjs` ESM helper libraries and `benchmark-native-datetime.mjs` moved to `scripts/legacy-archive/` with internal relative paths adjusted (`../` -> `../../`) and 15 live imports across 13 `test/*.test.mjs` files repointed (100% test parity). Remaining non-bench active scripts in `scripts/`: 8 (`build-native-tensor-cpu.mjs`, 5 `live_ref_keep`, 2 visual helpers).
5. **Stage 5 (Waves 5–6 done — `BENCH_LEFT=0`):** Wave 5 archived 75 unreferenced `benchmark-native-*.mjs`. Wave 6 repointed `.github/workflows/ci.yml` and all 11 entries in `src/agent-guide.mjs` to `sh scripts/gs bench` and archived the final 12 `benchmark-native-*.mjs` (`ACTIVE_MJS=8`, `ARCHIVED_MJS=112`, `BENCH_LEFT=0`).

## Non-Benchmark Scripts Inventory

| Script | Bytes | Category | Refs (test/pkg/ci/scripts/other) |
| --- | ---: | --- | --- |
| `scripts/benchmark-gs-multiregion-e2e.mjs` | 20201 | `live_ref_keep` | 1/N/0/0/0 |
| `scripts/bootstrap-native.mjs` | 11086 | `live_ref_keep` | 2/Y/0/0/0 |
| `scripts/build-native-tensor-cpu.mjs` | 1406 | `napi_addon_or_tensor` | 0/N/0/0/0 |
| `scripts/generate-docs.mjs` | 3148 | `live_ref_keep` | 0/Y/0/3/1 |
| `scripts/review-native-visual.mjs` | 9472 | `unique_legacy` | 0/N/0/1/2 |
| `scripts/revise-native-visual.mjs` | 6890 | `unique_legacy` | 0/N/0/0/3 |
| `scripts/run-tests.mjs` | 802 | `live_ref_keep` | 1/Y/0/0/0 |
| `scripts/stdio-fixture.mjs` | 935 | `live_ref_keep` | 72/N/0/1/0 |
5. **Stage 5 (Waves 5–6 done — `BENCH_LEFT=0`):** Wave 5 archived 75 unreferenced `benchmark-native-*.mjs`. Wave 6 repointed `.github/workflows/ci.yml` and all 11 entries in `src/agent-guide.mjs` to `sh scripts/gs bench` and archived the final 12 `benchmark-native-*.mjs` (`ACTIVE_MJS=8`, `ARCHIVED_MJS=112`, `BENCH_LEFT=0`).

## Remaining 8 Active `scripts/*.mjs` Audit (Stage 6 Readiness)

Audited after Wave 6 (`BENCH_LEFT=0`, `ACTIVE_MJS=8`, `ARCHIVED_MJS=112`):

| Script | Live Callers (excl. `legacy-archive/`) | Replacement Readiness |
| --- | --- | --- |
| `scripts/benchmark-gs-multiregion-e2e.mjs` | 1 (`test/gs-multiregion-e2e-bench.test.mjs`) | **Ready next wave** (replace test hook with pure-GS harness & archive). |
| `scripts/build-native-tensor-cpu.mjs` | 0 (optional C N-API `tensor-cpu` addon) | **Ready to archive** if N-API `tensor-cpu` bridge is retired; otherwise keep. |
| `scripts/bootstrap-native.mjs` | 4 (`package.json` `bootstrap`/`bootstrap:check`, 2 `test/*.test.mjs`) | **Medium** (requires repointing `package.json` + 2 tests to `scripts/gs` zero-libc bootstrap). |
| `scripts/generate-docs.mjs` | `package.json` `docs`, CI `npm run docs`; validation already covered by `gs_verify_release_gate.elf` + `gs_verify_examples_manifests.elf` | **Partially replaced** (needs pure-GS doc emitter to replace `npm run docs`). |
| `scripts/review-native-visual.mjs` | 3 (`integration/native-app/visual-review.mjs`, `scripts/revise-native-visual.mjs`, `src/agent-guide.mjs`) | **Coupled visual pipeline** (retire together with `revise-native-visual.mjs` + `integration/native-app/visual-*.mjs`). |
| `scripts/revise-native-visual.mjs` | 3 (`integration/native-app/visual-knowledge.mjs`, `integration/native-app/visual-revision.mjs`, `src/agent-guide.mjs`) | **Coupled visual pipeline** (retire together with `review-native-visual.mjs`). |
| `scripts/run-tests.mjs` | `package.json` `test`, `test/test-runner.test.mjs` (exact string assert) | **Keep** while `npm test` executes Node.js test suites. |
| `scripts/stdio-fixture.mjs` | 73 (`test/*.test.mjs` importing `StdioClientTransport`) | **Keep** while `node --test` suites remain active. |

### Wave C Update (`GS-ZERO-NODE-WAVE-C-MJS-RETIRE-AND-DOCS`)

- Archived `build-native-tensor-cpu.mjs` (optional C N-API dev bridge, 0 callers), `benchmark-gs-multiregion-e2e.mjs` (test repointed to `scripts/legacy-archive/`), and `generate-docs.mjs` (wrapped by pure-POSIX `scripts/generate-docs.sh` with zero-Node `--check`).
- Added minimal zero-libc semantic-graph / symbol-store index smoke kernel in `integration/native-symbol-store-zero-libc/` over `std/storage`.
- Active `scripts/*.mjs` reduced by Wave C by 3 files (`benchmark-gs-multiregion-e2e.mjs`, `build-native-tensor-cpu.mjs`, `generate-docs.mjs`); combined with Wave B (`review-native-visual.mjs`, `revise-native-visual.mjs`), **`ACTIVE_MJS=3`** (`bootstrap-native.mjs`, `run-tests.mjs`, `stdio-fixture.mjs`) and **`ARCHIVED_MJS=117`**.

### Wave D Update (`GS-ZERO-NODE-RETIRE-BOOTSTRAP-NATIVE`)

- Archived `scripts/bootstrap-native.mjs` to `scripts/legacy-archive/bootstrap-native.mjs` (internal `../src/` -> `../../src/` and `./gs-selfhost-bootstrap.sh` -> `../gs-selfhost-bootstrap.sh`).
- Switched `package.json` `"bootstrap"` -> `"sh scripts/gs bootstrap"` and `"bootstrap:check"` -> `"sh scripts/gs doctor"`.
- Repointed `test/native-bootstrap-module-admission.test.mjs` and `test/native-computation.test.mjs` to `../scripts/legacy-archive/bootstrap-native.mjs`.
- **`ACTIVE_MJS=2`** (`run-tests.mjs`, `stdio-fixture.mjs`), **`ARCHIVED_MJS=118`**.

### Wave E Update (`GS-ZERO-NODE-POSIX-TEST-SUITE`)

- Added pure-POSIX unified runner `scripts/test-zero-node-all.sh` (strictly `/bin/sh`, `0` direct `node` calls) executing all 10 zero-libc verification gates with per-step timings: `gs-zero-node-doctor.sh`, `gs-arena-bench.sh`, `verify-visual-zero-libc.sh`, `integration/native-symbol-store-zero-libc/verify.sh`, `test-gs-symbol-store.sh`, `test-gs-incremental-cache.sh`, `test-cap-io-runtime.sh`, `test-cap-io-e2e.sh`, `generate-docs.sh --check`, and `bench-mcp-zero-libc.sh`.
- **Runtime contour status:** the entire runtime/CLI/MCP/bench/visual/docs/symbol-store/cap-io contour runs with **`0` Node.js dependency**. The remaining **`ACTIVE_MJS=2`** (`scripts/run-tests.mjs`, `scripts/stdio-fixture.mjs`) are strictly dev JS test runners (`ARCHIVED_MJS=118`).

### Capability I/O CLI Sandbox Gate (`GS-CAP-IO-CLI-SANDBOX-AND-ALL-WIRE`)

- Exposed `sh scripts/gs run-sandboxed <elf> [args...]` (`commands=20` in `GS_UNIFIED_CLI`), auto-building zero-libc `.gs-cache/gs_cap_bpf_run.elf` (`9,680 B`, `20 insns / 160 B` BPF, `0` Node calls).
- Wired `scripts/test-cap-bpf-apps.sh` (`6/6` `apps/pure-gs/*` parity under seccomp-BPF) into `scripts/test-zero-node-all.sh` as a mandatory step.
