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
- Verified retained (`test/`-referenced): all 5 `build-native-*.mjs` (`datetime`: 4 tests, `network`: 1 test, `postgres`: 3 tests, `scram`: 6 tests, `websocket`: 1 test) remain active until Stage 4 test decoupling.

Remaining non-benchmark `scripts/*.mjs` (13) all have active live callers (`test/*.test.mjs`, `integration/native-app/`, `src/agent-guide.mjs`, `gs-agent.json`, or `package.json`) or are tied to the C N-API `tensor-cpu` addon (`build-native-tensor-cpu.mjs`).
