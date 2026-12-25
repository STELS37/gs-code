# Legacy Convergence — Batch 41 (`b41`)

- **Base**: `origin/main` (`d8cab741`)
- **Branch**: `feat/legacy-convergence-b41-20261225`
- **Target**: `x86_64-linux-gnu` zero-libc static ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)
- **Parity (`env -i PATH=""`)**: `GS_LC_B41_PARITY=31/31 FAIL=0`

## Modules

| Source | Binary | Size (B) | SHA256 | DET | INTERP / DYN / NEEDED |
| --- | --- | ---: | --- | --- | --- |
| `src/native-program-index.mjs` (from `3645f0dc^`) | `bin/gs_native_program_index.elf` | 12792 | `d2ab39c123112561ae63bef33dc8ed9f6498ad3f66e90b2ec6eb4ce1a76f1df3` | `true` | `0 / 0 / 0` |
| `src/native-program-journal.mjs` (from `3645f0dc^`) | `bin/gs_native_program_journal.elf` | 12744 | `8dce1716fe0c65c5a213b25a3168c315be8101988df5475ec714a80cc0217360` | `true` | `0 / 0 / 0` |
| `src/native-projection.mjs` (from `3645f0dc^`) | `bin/gs_native_projection.elf` | 12640 | `6426cf08b42e6f6a3027e72cc563fc63e35e56d2a29b8e0d062387d0898da06b` | `true` | `0 / 0 / 0` |

## Totals

- **Batch 41**: `3` ELF64, `38,176 B`, `31/31` parity
- **Cumulative (`b1`–`b41`)**: `123` ELF64, `1,407,992 B`, `1,940/1,940` parity
