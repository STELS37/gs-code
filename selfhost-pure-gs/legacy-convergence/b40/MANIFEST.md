# Legacy Convergence — Batch 40 (`b40`)

- **Base**: `origin/main` (`25d8dcbf`)
- **Branch**: `feat/legacy-convergence-b40-20261225`
- **Target**: `x86_64-linux-gnu` zero-libc static ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)
- **Parity (`env -i PATH=""`)**: `GS_LC_B40_PARITY=54/54 FAIL=0`

## Modules

| Source | Binary | Size (B) | SHA256 | DET | INTERP / DYN / NEEDED |
| --- | --- | ---: | --- | --- | --- |
| `src/native-physical-buffer.mjs` | `bin/gs_native_physical_buffer.elf` | 13240 | `e5e57c7a1b058201dde875d3a71137041fd5248834a5e5f8b4e7d27b04552f3c` | `true` | `0 / 0 / 0` |
| `src/native-polynomial.mjs` (from `3645f0dc^`) | `bin/gs_native_polynomial.elf` | 12888 | `bf8bddba16b16e4680911fdb9f40bf12a8ea5be19b5a0a651b602f93b22d3f9c` | `true` | `0 / 0 / 0` |
| `src/native-primary-directory.mjs` | `bin/gs_native_primary_directory.elf` | 12728 | `24b8f6befae86d1a762c716b0f02df747a9376ce425d1d96ea97e93f2d13ca37` | `true` | `0 / 0 / 0` |

## Totals

- **Batch 40**: `3` ELF64, `38,856 B`, `54/54` parity
- **Cumulative (`b1`–`b40`)**: `120` ELF64, `1,369,816 B`, `1,909/1,909` parity
