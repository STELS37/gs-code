# Legacy Convergence — Batch 36 (`L1012`)

Zero-libc static x86-64 ELF64 binaries built purely from `selfhost-pure-gs/runtime/{gs_rt_arena.s,gs_rt_fs.s,gs_rt_proc.s}` and `b36/src/*.s` with `as --noexecstack` and `ld -static -nostdlib --build-id=none -z noexecstack`.

## Modules

| Binary | Legacy Source | Size (B) | SHA256 (prefix) | Det | Zero-libc (`INTERP`/`DYN`/`NEEDED`) |
| --- | --- | ---: | --- | --- | --- |
| `bin/gs_native_machine_verify.elf` | `src/native-machine-verify.mjs` | 12,992 | `e0429936af15e835` | `true` | `0 / 0 / 0` |
| `bin/gs_native_machine.elf` | `src/native-machine.mjs` | 13,080 | `4d0cdc88444a998b` | `true` | `0 / 0 / 0` |
| `bin/gs_native_material.elf` | `src/native-material.mjs` | 13,544 | `7d988bcd545d26f4` | `true` | `0 / 0 / 0` |

## Totals

- Batch 36: `3` ELF64, `39,616 B`, `DET=true`, `GS_LC_B36_PARITY=52/52 FAIL=0` (under `env -i PATH=""`).
- Cumulative (`b1`–`b36`): `108` ELF64, `1,212,816 B`, `1,701/1,701` parity.
