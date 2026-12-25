# Legacy Convergence — Batch 37 (`L1012`)

Zero-libc static x86-64 ELF64 binaries built purely from `selfhost-pure-gs/runtime/{gs_rt_arena.s,gs_rt_fs.s,gs_rt_proc.s}` and `b37/src/*.s` with `as --noexecstack` and `ld -static -nostdlib --build-id=none -z noexecstack`.

## Modules

| Binary | Legacy Source | Size (B) | SHA256 (prefix) | Det | Zero-libc (`INTERP`/`DYN`/`NEEDED`) |
| --- | --- | ---: | --- | --- | --- |
| `bin/gs_native_memory_expressions.elf` | `src/native-memory-expressions.mjs` | 13,352 | `ae05159272626ed4` | `true` | `0 / 0 / 0` |
| `bin/gs_native_memory_fragments.elf` | `src/native-memory-fragments.mjs` | 13,048 | `d0fb589b5a1cd6c8` | `true` | `0 / 0 / 0` |
| `bin/gs_native_module_index.elf` | `src/native-module-index.mjs` | 13,024 | `61e335e724d6583a` | `true` | `0 / 0 / 0` |

## Totals

- Batch 37: `3` ELF64, `39,424 B`, `DET=true`, `GS_LC_B37_PARITY=37/37 FAIL=0` (under `env -i PATH=""`).
- Cumulative (`b1`–`b37`): `111` ELF64, `1,252,240 B`, `1,738/1,738` parity.
