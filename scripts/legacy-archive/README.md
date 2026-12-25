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
