# Zero-Node Migration Status (`scripts/*.mjs`, `scripts/*.js`)

Audit baseline: `origin/main` (`064f08bc`)

## Summary Counts

| Metric | Count |
| --- | ---: |
| Total active `scripts/*.mjs` + `scripts/*.js` | **20** |
| Active `.mjs` files | 20 |
| Archived deprecated `.mjs` (`scripts/legacy-archive/`) | **100** |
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
| `bench_covered` | 12 (91/91 covered, 79 archived in Waves 3–5) | Fully covered by `integration/native-bench-zero-libc/` (`scripts/gs bench`, 96/96 `det=true`). Safe to archive in Stage 2 after test/doc link cleanup. |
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
5. **Stage 5 (Wave 5 done — bulk bench archive):** Archived 75 unreferenced `benchmark-native-*.mjs` scripts into `scripts/legacy-archive/` (`ACTIVE_MJS=20`, `ARCHIVED_MJS=100`). Remaining 12 `benchmark-native-*.mjs` are kept due to live references in `.github/workflows/ci.yml` (`benchmark-native-agent-edit.mjs`) and `src/agent-guide.mjs`.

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
5. **Stage 5 (Wave 5 done — bulk bench archive):** Archived 75 unreferenced `benchmark-native-*.mjs` scripts into `scripts/legacy-archive/` (`ACTIVE_MJS=20`, `ARCHIVED_MJS=100`). Remaining 12 `benchmark-native-*.mjs` are kept due to live references in `.github/workflows/ci.yml` (`benchmark-native-agent-edit.mjs`) and `src/agent-guide.mjs`.
