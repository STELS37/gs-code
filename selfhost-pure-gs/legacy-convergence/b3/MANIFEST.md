# Legacy JS/MJS Convergence — Batch 3 (`selfhost-pure-gs/legacy-convergence/b3`)

Standalone deterministic zero-libc ELF64 replacements for 3 pure-logic modules under `src/` (zero edits to `src/selfhost/*.gs`, `scripts/`, `integration/`, `test/`, or `selfhost-pure-gs/subsystems/`):

| Binary | Legacy Source | Size (B) | SHA-256 | Build |
|---|---|---:|---|---|
| `bin/gs_native_proof_space.elf` | `src/native-proof-space.mjs` | 12,112 | `e713d2871775bab319d1cef2adbf0962b36f14295a0895adc6da7f15386c32cb` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_wire_targets.elf` | `src/stdlib/wire-targets.mjs` | 11,848 | `05c80852a37077f079091a26339018db03c6ae6372cb1ccc543f74438fdb1719` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_native_decision.elf` | `src/native-decision.mjs` | 11,976 | `fd3f2bda10c6e4c3a87c38af25d0ab8335b3aa56c1463cfa43ab0395ff513921` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |

- Total ELF64 size: **35,936 B** (3 ELFs; cumulative B1+B2+B3 = **9 ELFs, 109,552 B**)
- Runtime: `selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s` (`as --64` + `ld -nostdlib --build-id=none -z noexecstack`)
- Differential parity + fail-closed negative tests (`env -i PATH=""`, incl. live Node ESM cross-checks on `wire-targets.mjs` and `native-decision.mjs`): **`GS_LC_B3_PARITY=34/34 FAIL=0 p50=0.324ms p95=0.677ms`** (cumulative **122/122 PASS**)
- Checksums: `SHA256SUMS` **3/3 OK**
- Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
