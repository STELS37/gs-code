# GS-CODE Legacy Convergence — Batch 5

Standalone zero-libc deterministic ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b5/`, linked against `selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s`.

## Binaries (`3` ELFs, `37,440 B`)

| Binary | Replaces | Size (B) | SHA-256 | CLI |
| --- | --- | ---: | --- | --- |
| `bin/gs_native_machine_targets.elf` | `src/native-machine-targets.mjs` | `12,856` | `2d0bd26d6bb7423b09647a9378eef2b71b2082d505cb0920565b7953bcec423f` | `<targets\|args <t>\|regs <t>\|info <t>>` |
| `bin/gs_native_cohort_kernel.elf` | `src/native-cohort-kernel.mjs` | `11,760` | `cf580a0d5d6e2423443dc26abf844ff0e5dc1e978be49d4055d1408e152e0156` | `<path\|hash\|verify <hash>>` |
| `bin/gs_native_machine_values.elf` | `src/native-machine-values.mjs` | `12,824` | `4f623659db8c381b56dc8332718cb2696834a16922d2e5b7a637f99c60c109b7` | `<width:1..64> <op> <a> [b]` |

## Verification

- Determinism: `DET=true` (double-link identical hashes)
- Static zero-libc: `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 ELFs
- Empty environment execution: `env -i PATH=""`
- Differential parity vs live Node ESM imports + fail-closed negative tests (`rc=2` bad usage/width/op/non-numeric, `rc=1` unknown target / hash mismatch): `GS_LC_B5_PARITY=64/64 FAIL=0 p50=0.301ms`
- Checksums: `SHA256SUMS 3/3 OK`
- Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
- Cumulative B1–B5: `15` ELFs, `183,032 B`, `220/220` combined parity
