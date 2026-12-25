# Legacy Convergence Batch 8 (`selfhost-pure-gs/legacy-convergence/b8`)

Deterministic standalone zero-libc ELF64 replacements for 3 uncovered pure-logic modules under `src/`, built against `selfhost-pure-gs/runtime/gs_rt_*.s` and verified under `env -i PATH=""`.

## Binaries

| Binary | Legacy Source | Size (B) | SHA-256 | CLI Contract | Verification |
|---|---|---:|---|---|---|
| `bin/gs_native_program_codec.elf` | `src/native-program-codec.mjs` | 11,728 | `1362584fe256f7a823838975bc9851d25158446bd66e2fe84a56190b383c8c3c` | `<graph-schema\|wire-schema\|is-hash <value>>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_native_tensor_dispatch.elf` | `src/native-tensor-dispatch.mjs` | 11,936 | `7248d1b13faebbaa9d388ff707230a81242c7ae3ad7759ba341053c5355d5720` | `<schema\|cpu-modes\|formats\|objectives\|omp-env>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_zero_dep_elf_audit.elf` | `src/migration-pure-gs-backend.mjs` | 11,816 | `09bb335dac5de5898fbcedacf391aaaba98da4870d7256ba2a5e354b15f33856` | `<elf-path>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |

## Totals & Gates

- **Batch 8**: 3 ELFs, `35,480 B`, `GS_LC_B8_PARITY=34/34 FAIL=0 p50=0.320ms`, `SHA256SUMS 3/3 OK`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
- **Cumulative (B1–B8)**: 24 ELFs, `290,504 B`, `335/335 PASS`.
- **Note**: `gs_zero_dep_elf_audit.s` performs static ELF64 header (`magic`, `ELFCLASS64`, `ELFDATA2LSB`, `ET_EXEC`) and program header (`PT_INTERP`, `PT_DYNAMIC`) auditing using direct Linux x86-64 syscalls (`open=2`, `read=0`, `pread=17`, `close=3`) alongside `gs_rt_*` I/O/exit helpers.
