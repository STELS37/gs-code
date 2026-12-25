# Legacy Convergence — Batch 42 (`b42`)

- **Base**: `origin/main` (`cfc5a3e4`)
- **Branch**: `feat/legacy-convergence-b42-20261225`
- **Target**: `x86_64-linux-gnu` zero-libc static ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)
- **Parity (`env -i PATH=""`)**: `GS_LC_B42_PARITY=35/35 FAIL=0`

## Modules

| Source | Binary | Size (B) | SHA256 | DET | INTERP / DYN / NEEDED |
| --- | --- | ---: | --- | --- | --- |
| `src/native-proof.mjs` | `bin/gs_native_proof.elf` | 12688 | `e1dc24bfdde66a222d5092a229a0fe57ff2e811c316ed5d2e95ff2ffbd9a995f` | `true` | `0 / 0 / 0` |
| `src/native-python-codegen.mjs` | `bin/gs_native_python_codegen.elf` | 13184 | `b024fe0aa5a727c0d414d7f3ab585c2beef3775d9cfe3685e00e15c1e7248621` | `true` | `0 / 0 / 0` |
| `src/native-raster-geometry.mjs` | `bin/gs_native_raster_geometry.elf` | 12688 | `6baa40766cbd206043320e06d61c6e73163c44f42b0d24843ada946da4560a50` | `true` | `0 / 0 / 0` |

## Totals

- **Batch 42**: `3` ELF64, `38,560 B`, `35/35` parity
- **Cumulative (`b1`–`b42`)**: `126` ELF64, `1,446,552 B`, `1,975/1,975` parity
