# Deprecated Legacy `.mjs` Scripts (Wave 1 Archive)

Archived by `GS-LEGACY-MJS-RETIRE-WAVE1` after verifying zero live code callers across `test/`, `package.json`, `.github/`, `scripts/`, `integration/`, `apps/`, and `src/`.

## Replacements & Status
- `seal-native-runtime.mjs` -> `scripts/seal-native-runtime.sh`
- `verify-zero-deps.mjs` -> `scripts/verify-zero-deps.sh` / `scripts/zero-libc-generators/gs_verify_zero_deps.c`
- `benchmark-declaration-impact.mjs` -> `scripts/zero-libc-benchmarks/gs_bench_decl_impact.c`
- `benchmark-snapshot-merkle.mjs` -> `scripts/zero-libc-benchmarks/gs_bench_merkle_policy.c`
- `benchmark-durable-capture.mjs`, `benchmark-evolution-*.mjs`, `benchmark-incremental.mjs`, `benchmark-snapshot-store.mjs`, `calibrate-native-tensor-dispatch.mjs` -> deprecated (historical references only in `docs/` / `evolution/catalog/`).

All 91 `scripts/benchmark-native-*.mjs` remain covered 100% by `integration/native-bench-zero-libc/` (`scripts/gs bench`, 96 harnesses).
Active scripts with live references (`live_ref_keep`, `napi_addon_or_tensor`, and `test/`-referenced `build-native-*.mjs`) were NOT moved.

## Wave 2 (`GS-LEGACY-MJS-RETIRE-WAVE2`)
- `verify-selfhost-merged-smoke.mjs` -> replaced by `scripts/zero-libc-generators/gs_verify_selfhost_smoke.c` (`GS_SELFHOST_SMOKE_BIN=PASS`)
- `verify-zero-dependency-pipeline.mjs` -> replaced by `scripts/zero-libc-generators/gs_verify_release_gate.c` + `integration/native-verify-suite-zero-libc/gs_verify_suite_contract_gate.gs`

## Wave 3 (`GS-LEGACY-MJS-RETIRE-WAVE3`)
- `calibrate-native-arithmetic.mjs` -> archived together with its only 3 callers (`benchmark-native-arithmetic-cost.mjs`, `benchmark-native-arithmetic-economy.mjs`, `benchmark-native-arithmetic-feedback.mjs`), preserving relative imports inside `scripts/legacy-archive/`. All 3 benchmarks are already covered by `integration/native-bench-zero-libc/` (`bench_arithmetic_cost`, `bench_arithmetic_economy`, `bench_arithmetic_feedback`).
- Wave 3 retained all 5 `build-native-*.mjs` temporarily; Wave 4 decoupled and archived them below.

## Wave 4 (`GS-LEGACY-MJS-RETIRE-WAVE4-TEST-DECOUPLE`)
- Moved all 5 ESM builder/helper libraries `build-native-{datetime,network,postgres,scram,websocket}.mjs` plus `benchmark-native-datetime.mjs` (already covered by `bench_datetime` in `integration/native-bench-zero-libc/`) into `scripts/legacy-archive/`.
- Updated internal relative paths (`../` -> `../../`) inside the 5 archived `.mjs` libraries and updated all 15 live imports across 13 `test/*.test.mjs` files to point to `../scripts/legacy-archive/` so 100% of JS/WASM test exports remain intact while clearing `scripts/`.
- Note: pure-POSIX `scripts/build-native-*.sh` wrappers handle ELF64 CLI builds (`scripts/gs build`) and do not expose JS/WASM in-memory compiler APIs required by those unit tests.

## Wave 5 (`GS-LEGACY-MJS-RETIRE-WAVE5-BENCH-ARCHIVE`)
- Archived **75** unreferenced `benchmark-native-*.mjs` scripts into `scripts/legacy-archive/` (`91/91` benchmarks remain 100% covered by `96` pure-GS zero-libc ELF64 harnesses in `integration/native-bench-zero-libc/`).
- Wave 5 retained 12 `benchmark-native-*.mjs` temporarily; Wave 6 decoupled and archived all 12 below.

## Wave 6 (`GS-LEGACY-MJS-RETIRE-WAVE6-BENCH-ZERO`)
- Repointed `.github/workflows/ci.yml` (`benchmark-native-agent-edit.mjs`) and all 11 entries in `src/agent-guide.mjs` to `sh scripts/gs bench` (`integration/native-bench-zero-libc/`, 96/96 PASS).
- Archived the final **12** `scripts/benchmark-native-*.mjs` files into `scripts/legacy-archive/`.
- **Milestone:** `BENCH_LEFT=0`, `ACTIVE_MJS=8`, `ARCHIVED_MJS=112`.
- Retained only the 8 non-benchmark `scripts/*.mjs`: `build-native-tensor-cpu.mjs` (`napi_addon_or_tensor`), 5 `live_ref_keep`, and 2 visual helpers (`review-native-visual.mjs`, `revise-native-visual.mjs`).

## Wave B (`GS-ZERO-NODE-WAVE-B-VISUAL-ZERO-LIBC`)
- Archived `review-native-visual.mjs` and `revise-native-visual.mjs` into `scripts/legacy-archive/` with internal relative imports updated (`../` -> `../../`).
- Repointed `integration/native-app/visual-{review,revision,knowledge}.mjs`, `src/agent-guide.mjs`, and `gs-agent.json`.
- Added zero-libc pure-GS visual parity gate: `integration/native-visual-zero-libc/gs_visual_parity.gs` + `scripts/verify-visual-zero-libc.sh` (`GS_VISUAL_ZERO_LIBC=PASS`, `0` Node.js dependencies).
- **Milestone:** `ACTIVE_MJS=6`, `ARCHIVED_MJS=114`.

## Wave C (`GS-ZERO-NODE-WAVE-C-MJS-RETIRE-AND-DOCS`)
- `build-native-tensor-cpu.mjs` -> archived (0 runtime references; optional C N-API dev bridge; internal `../` -> `../../` adjusted).
- `benchmark-gs-multiregion-e2e.mjs` -> archived (internal `../` -> `../../` and `repoRoot` adjusted); `test/gs-multiregion-e2e-bench.test.mjs` repointed to `scripts/legacy-archive/benchmark-gs-multiregion-e2e.mjs`.
- `generate-docs.mjs` -> archived (internal `../` -> `../../` adjusted); `package.json` `docs` now invokes pure-POSIX `scripts/generate-docs.sh` backed by zero-libc `gs_verify_release_gate.elf` + `gs_verify_examples_manifests.elf` (`--check` is 100% zero-Node).
- Added minimal zero-libc symbol-store test-index kernel: `integration/native-symbol-store-zero-libc/` (`symbol_store.gs`, `verify.sh`, `README.md`, `SYMBOL_STORE_ZERO_LIBC=PASS`).
- **Milestone (after Wave B + Wave C):** `ACTIVE_MJS=3` (`bootstrap-native.mjs`, `run-tests.mjs`, `stdio-fixture.mjs`), `ARCHIVED_MJS=117`.

## Wave D (`GS-ZERO-NODE-RETIRE-BOOTSTRAP-NATIVE`)
- Archived `bootstrap-native.mjs` into `scripts/legacy-archive/` with internal relative paths updated (`../src/` -> `../../src/`, `./gs-selfhost-bootstrap.sh` -> `../gs-selfhost-bootstrap.sh`).
- Repointed `package.json` `bootstrap` -> `sh scripts/gs bootstrap` and `bootstrap:check` -> `sh scripts/gs doctor`.
- Repointed `test/native-bootstrap-module-admission.test.mjs` and `test/native-computation.test.mjs` to `../scripts/legacy-archive/bootstrap-native.mjs`.
- **Milestone:** `ACTIVE_MJS=2` (only dev runners `run-tests.mjs` and `stdio-fixture.mjs`), `ARCHIVED_MJS=118`.
## Generated Modules Archive (`GS-STDLIB-GATE-DECOUPLE-12-GEN-MJS`)
- Repointed 12 `linux-receipt` entries in `integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.c` to `../scripts/legacy-archive/generated/` and rebuilt `stdlib_targets_gate.elf` deterministically (`SHA256SUMS` updated).
- Moved the **12** modules from `src/generated/` into `scripts/legacy-archive/generated/` (`src_generated_mjs`: `88` → `76`).

- Wave 2 (`GS-ZERO-NODE-SRC-GEN-WAVE2-DECOUPLE`): archived 5 zero-reference receipt files (`native-record-{elf-linker,emitter,projector}-linux.mjs`, `native-source-inventory-{builder,resolver}-linux.mjs`) from `src/generated/` (`76 -> 71`). Corresponding `.elf` binaries in `selfhost-pure-gs/gen/` remain active and unchanged.

- Wave 3 (`src/generated/*.mjs` `71 -> 67`): archived 4 test/gate-only `*-linux.mjs` receipt files (`native-png-linux.mjs`, `native-raster-geometry-linux.mjs`, `native-raster-pixels-linux.mjs`, `native-utf8-source-linux.mjs`) after repointing `stdlib_targets_gate.c` (0 remaining `generated/*.mjs` refs), `src/selfhost/bootstrap-targets.mjs`, and 4 `test/native-*.test.mjs` files; 5 single-ref `selfhostModules` entries remain live in `src/selfhost/modules.mjs`.

- **Wave 4 (`GS-ZERO-NODE-GENERATED-WAVE4-RETIRE`):** Archived `16` additional `src/generated/*.mjs` files (`67 -> 51`) under `scripts/legacy-archive/generated/` (final `2` `*-linux.mjs` receipts, `6` zero-static-import modules, and `8` single-caller leaf modules).

- **Wave 5 (`GS-ZERO-NODE-GENERATED-WAVE5-RETIRE`):** Archived `22` additional `src/generated/*.mjs` files (`51 -> 29`, `src_mjs` `428 -> 406`) under `scripts/legacy-archive/generated/` (zero-gate low-fan-in crypto/PQ, storage, primary-directory, search, emitter, unicode, and type-graph modules).

- **Wave 6 (`GS-ZERO-NODE-GENERATED-WAVE6-RETIRE`):** Archived `18` zero-gate `src/generated/*.mjs` files (`29 -> 11`, `src_mjs` `406 -> 388`) under `scripts/legacy-archive/generated/`; only `11` gate-referenced files remain in `src/generated/`.

- **Wave 7 — Final (`GS-ZERO-NODE-GENERATED-WAVE7-FINAL`):** Archived the final `11` `src/generated/*.mjs` files (`11 -> 0`, `src_mjs` `388 -> 377`) under `scripts/legacy-archive/generated/` and repointed the last `3` `stdlib_targets_gate.c` entries (`stdlib_targets_gate.elf` rebuilt + `SHA256SUMS` updated). **Milestone:** `src_generated_mjs=0`.
