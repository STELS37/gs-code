# Legacy Convergence — Batch 44 (`b44`)

- **Base**: `origin/main` (`20749f2e`)
- **Branch**: `feat/legacy-convergence-b44-20261225`
- **Target**: `x86_64-linux-gnu` zero-libc static ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)
- **Parity (`env -i PATH=""`)**: `GS_LC_B44_PARITY=45/45 FAIL=0`

## Modules

| Source | Binary | Size (B) | SHA256 | DET | INTERP / DYN / NEEDED |
| --- | --- | ---: | --- | --- | --- |
| `src/native-semantics.mjs` | `bin/gs_native_semantics.elf` | 12456 | `c171cf9a6cd34d0b14cb0303fd2a1dabe994a4b9f12d8a51821cb2fb5c8b5e7b` | `true` | `0 / 0 / 0` |
| `src/native-source-view.mjs` | `bin/gs_native_source_view.elf` | 12336 | `45a58aca0041746c29830e6a1592f978df936ce14fa3552382e5887531c50d48` | `true` | `0 / 0 / 0` |
| `src/native-vector.mjs` | `bin/gs_native_vector.elf` | 12544 | `b234aa8b5d20a169dc91b1b2b4de6860cb50b3f2d8708aa8d616410f0b27d4a2` | `true` | `0 / 0 / 0` |

## Totals

- **Batch 44**: `3` ELF64, `37,336 B`, `45/45` parity
- **Cumulative (`b1`–`b44`)**: `132` ELF64, `1,520,976 B`, `2,064/2,064` parity
