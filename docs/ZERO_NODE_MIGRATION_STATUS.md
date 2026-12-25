# Zero-Node Migration Status (`scripts/*.mjs`, `scripts/*.js`)

Audit baseline: `origin/main` (`064f08bc`)

## Summary Counts

| Metric | Count |
| --- | ---: |
| Total legacy `scripts/*.mjs` + `scripts/*.js` | **120** |
| `.mjs` files | 120 |
| `.js` files | 0 |
| `integration/native-bench-zero-libc/` harnesses (`manifest.tsv`) | **96** |
| `scripts/benchmark-native-*.mjs` covered by pure-GS ELF64 | **91 / 91 (100%)** |
| Covered by `integration/native-crypto-zero-libc/` | 0 |
| Covered by `scripts/*.sh` or `scripts/zero-libc-generators/` | 7 |
| C N-API / `tensor-cpu` addon or runtime bridges | 1 |
| Tooling / unique scripts (`.mjs`/`.js` outside bench) | 21 |
| Files referenced by `package.json` | 3 |
| Files referenced by `test/` | 10 |
| Files referenced by `.github/` | 1 |
| Non-benchmark files with zero live references | 10 |

## Category Breakdown

| Category | Count | Policy |
| --- | ---: | --- |
| `bench_covered` | 91 | Fully covered by `integration/native-bench-zero-libc/` (`scripts/gs bench`, 96/96 `det=true`). Safe to archive in Stage 2 after test/doc link cleanup. |
| `crypto_zero_libc_covered` | 0 | Covered by `integration/native-crypto-zero-libc/`. Keep until `test/`/`package.json` stop invoking them. |
| `posix_or_zlg_covered` | 7 | Shadowed by pure-POSIX `.sh` wrappers or `scripts/zero-libc-generators/`. Safe to retire once zero callers remain. |
| `napi_addon_or_tensor` | 1 | Tied to C N-API `tensor-cpu` / native tensor addon; keep while N-API bridge is active. |
| `tooling_unique_or_ref` | 2 | Build/verify/check scripts with unique logic or remaining shell/CI hooks; migrate incrementally to pure-GS ELF64 or `scripts/gs`. |
| `live_ref_keep` | 5 | Actively referenced by `test/`, `package.json`, or `.github/`; **do not delete** until callers migrate. |
| `unique_legacy` | 14 | Unreferenced or script-internal helpers holding unique logic; review individually before archiving. |

## Staged Safe Retirement Plan

1. **Stage 1 (Done):** 100% of `scripts/benchmark-native-*.mjs` (`91/91`) are backed by deterministic pure-GS zero-libc ELF64 harnesses in `integration/native-bench-zero-libc/` (`96` harnesses, `195/195 SHA256SUMS`, `scripts/gs bench` PASS).
2. **Stage 2 (No-risk archival):** Archive non-referenced `bench_covered` and `posix_or_zlg_covered` scripts to `archive/legacy-scripts/` only after verifying `package.json`, `test/`, and `.github/` have zero live references.
3. **Stage 3 (Tooling/verifier migration):** Replace remaining `tooling_unique_or_ref` and `unique_legacy` scripts with `scripts/gs` subcommands and `scripts/zero-libc-generators/` ELF64 verifiers.
4. **Stage 4 (Test & N-API decoupling):** Port remaining `test/*.test.mjs` callers and `tensor-cpu` N-API harnesses so Node.js is only retained where explicitly required for C N-API compatibility.

## Non-Benchmark Scripts Inventory

| Script | Bytes | Category | Refs (test/pkg/ci/scripts/other) |
| --- | ---: | --- | --- |
| `scripts/benchmark-declaration-impact.mjs` | 2350 | `unique_legacy` | 0/N/0/1/0 |
| `scripts/benchmark-durable-capture.mjs` | 6282 | `unique_legacy` | 0/N/0/0/0 |
| `scripts/benchmark-evolution-exchange.mjs` | 3901 | `unique_legacy` | 0/N/0/0/0 |
| `scripts/benchmark-evolution-friction.mjs` | 3289 | `unique_legacy` | 0/N/0/0/0 |
| `scripts/benchmark-evolution-lookup.mjs` | 2860 | `unique_legacy` | 0/N/0/0/0 |
| `scripts/benchmark-evolution-reuse.mjs` | 13467 | `unique_legacy` | 0/N/0/0/0 |
| `scripts/benchmark-evolution-rewrite.mjs` | 6083 | `unique_legacy` | 0/N/0/0/0 |
| `scripts/benchmark-gs-multiregion-e2e.mjs` | 20201 | `live_ref_keep` | 1/N/0/0/0 |
| `scripts/benchmark-incremental.mjs` | 4869 | `unique_legacy` | 0/N/0/0/0 |
| `scripts/benchmark-snapshot-merkle.mjs` | 2268 | `unique_legacy` | 0/N/0/1/0 |
| `scripts/benchmark-snapshot-store.mjs` | 2925 | `unique_legacy` | 0/N/0/0/0 |
| `scripts/bootstrap-native.mjs` | 11086 | `live_ref_keep` | 2/Y/0/0/0 |
| `scripts/build-native-datetime.mjs` | 8790 | `posix_or_zlg_covered` | 4/N/0/2/0 |
| `scripts/build-native-network.mjs` | 5496 | `posix_or_zlg_covered` | 1/N/0/1/0 |
| `scripts/build-native-postgres.mjs` | 3549 | `posix_or_zlg_covered` | 3/N/0/1/0 |
| `scripts/build-native-scram.mjs` | 6798 | `posix_or_zlg_covered` | 6/N/0/1/0 |
| `scripts/build-native-tensor-cpu.mjs` | 1406 | `napi_addon_or_tensor` | 0/N/0/0/0 |
| `scripts/build-native-websocket.mjs` | 5632 | `posix_or_zlg_covered` | 1/N/0/1/0 |
| `scripts/calibrate-native-arithmetic.mjs` | 3928 | `unique_legacy` | 0/N/0/3/0 |
| `scripts/calibrate-native-tensor-dispatch.mjs` | 20241 | `unique_legacy` | 0/N/0/0/0 |
| `scripts/generate-docs.mjs` | 3148 | `live_ref_keep` | 0/Y/0/3/1 |
| `scripts/review-native-visual.mjs` | 9472 | `unique_legacy` | 0/N/0/1/2 |
| `scripts/revise-native-visual.mjs` | 6890 | `unique_legacy` | 0/N/0/0/3 |
| `scripts/run-tests.mjs` | 802 | `live_ref_keep` | 1/Y/0/0/0 |
| `scripts/seal-native-runtime.mjs` | 10291 | `posix_or_zlg_covered` | 0/N/0/1/0 |
| `scripts/stdio-fixture.mjs` | 935 | `live_ref_keep` | 72/N/0/1/0 |
| `scripts/verify-selfhost-merged-smoke.mjs` | 5177 | `tooling_unique_or_ref` | 0/N/0/3/0 |
| `scripts/verify-zero-dependency-pipeline.mjs` | 6062 | `tooling_unique_or_ref` | 0/N/0/2/1 |
| `scripts/verify-zero-deps.mjs` | 3232 | `posix_or_zlg_covered` | 0/N/0/3/0 |
