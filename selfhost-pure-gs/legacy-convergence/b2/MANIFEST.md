# Legacy JS/MJS Convergence — Batch 2 (`selfhost-pure-gs/legacy-convergence/b2`)

Standalone deterministic zero-libc ELF64 replacements for 3 pure-logic modules under `src/` (zero edits to `src/selfhost/*.gs`, `scripts/`, `integration/`, `test/`, or `selfhost-pure-gs/subsystems/`):

| Binary | Legacy Source | Size (B) | SHA-256 | Build |
|---|---|---:|---|---|
| `bin/gs_native_path.elf` | `src/native-path.mjs` | 12,984 | `e329ff0a60b6f2fb4e51ecbfd7a76b0eeb03f81731f1ebb7888f716cca5a144f` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_native_dataflow.elf` | `src/native-dataflow.mjs` | 12,088 | `c701ae46cc8f5e06405742d58b8bfa9332d62d73b706756fff6cf8945412fa0b` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_auth_modules.elf` | `src/stdlib/authentication-modules.mjs` | 12,288 | `3964bdcc8942b159f8d7400d0f0e7b9617deef21a2ba0be63de86a99f352cdf6` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |

- Total ELF64 size: **37,360 B** (3 ELFs; cumulative B1+B2 = **6 ELFs, 73,616 B**)
- Runtime: `selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s` (`as --64` + `ld -nostdlib --build-id=none -z noexecstack`)
- Differential parity + fail-closed negative tests (`env -i PATH=""`, incl. live Node ESM cross-checks on all 3 modules): **`GS_LC_B2_PARITY=46/46 FAIL=0 p50=0.343ms p95=2.203ms`**
- Checksums: `SHA256SUMS` **3/3 OK**
- Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
