# Legacy JS/MJS Convergence — Batch 1 (`selfhost-pure-gs/legacy-convergence/b1`)

Standalone deterministic zero-libc ELF64 replacements for 3 pure-logic modules under `src/` (zero edits to `src/selfhost/*.gs`, `scripts/`, `integration/`, `test/`, or `selfhost-pure-gs/subsystems/`):

| Binary | Legacy Source | Size (B) | SHA-256 | Build |
|---|---|---:|---|---|
| `bin/gs_native_storage_backend.elf` | `src/native-storage-backend.mjs` | 12,112 | `3b01274d62f84ba80924ca1d9389f0dbb4781b6289b6ca2dc425ba1b36a20b0f` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_linear_checker_format.elf` | `src/native-linear-checker-format.mjs` | 12,168 | `101c8cbd1da1a9e65a2387ec64c4302b8c971d51c83afc18e23397dabfd51cd1` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_native_local_paths.elf` | `src/native-local-paths.mjs` | 11,976 | `8998834aaf048ef07887b8801922fc329d6a754c4f2569dce375448fa93be7fa` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |

- Total ELF64 size: **36,256 B** (3 ELFs)
- Runtime: `selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s` (`as --64` + `ld -nostdlib --build-id=none -z noexecstack`)
- Differential parity + fail-closed negative tests (`env -i PATH=""`, incl. live Node ESM cross-check): **`GS_LC_B1_PARITY=42/42 FAIL=0 p50=0.327ms p95=1.780ms`**
- Checksums: `SHA256SUMS` **3/3 OK**
- Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
